import { createServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { TextDecoder } from 'node:util';
import { AuthError } from './auth.mjs';
import { assertSupportedNode, clockFrom, openHubStore } from './store.mjs';
import { createIdentity } from './identity.mjs';
import { createConfiguration } from './configuration.mjs';
import { createFinancialGovernance } from './financial.mjs';
import { createOperations } from './operations.mjs';
import { createInventoryAndReports } from './inventory.mjs';
import { certFingerprintSha256, createLanPairing } from './lan.mjs';
import { createPrinting } from './printing.mjs';
import { createMedia, mediaKeyPattern } from './media.mjs';

const loopback = '127.0.0.1';
const maxBody = 8192;
const windowMs = 60_000;
const uuid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const scopedRoute = new RegExp(`^/api/v1/tenants/(${uuid})/outlets/(${uuid})/(.+)$`);
const revokeDeviceRoute = new RegExp(`^devices/(${uuid})/revoke$`);
const revokeUserRoute = new RegExp(`^users/(${uuid})/revoke-access$`);
const tokenPattern = /^[a-f0-9]{64}$/;
const require = (condition, code, status = 400) => { if (!condition) throw new AuthError(code, status); };

function respond(res, status, body) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Connection': 'close',
    ...(status === 429 ? { 'Retry-After': '60' } : {}),
  });
  res.end(JSON.stringify(body));
}

function requestBoundary(req, port, { tlsEnabled = false, allowedHosts = null } = {}) {
  const headers = req.headersDistinct;
  if (!tlsEnabled) {
    require(req.socket.remoteAddress === loopback && req.socket.localAddress === loopback &&
      headers.host?.length === 1 && headers.host[0] === `${loopback}:${port}`, 'HOST_DENIED', 403);
  } else {
    require(headers.host?.length === 1 && allowedHosts.has(headers.host[0]), 'HOST_DENIED', 403);
  }
  require(!Object.keys(headers).some(key => key === 'origin' || key === 'forwarded' || key.startsWith('x-forwarded-') || key === 'sec-fetch-site' || key === 'cookie'), 'ORIGIN_DENIED', 403);
  for (const name of ['authorization', 'x-tavora-device-id', 'x-tavora-device-secret', 'content-type']) {
    require(!headers[name] || headers[name].length === 1, 'INVALID_HEADERS');
  }
  if (req.method === 'GET') require(!req.headers['transfer-encoding'] && (!req.headers['content-length'] || req.headers['content-length'] === '0'), 'UNEXPECTED_BODY');
}

function respondBinary(res, status, bytes, contentType) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, {
    'Content-Type': contentType,
    'Content-Length': bytes.length,
    'Cache-Control': 'private, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Connection': 'close',
  });
  res.end(bytes);
}

function readJson(req, limit = maxBody) {
  require(/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'] ?? '') && !req.headers['content-encoding'], 'JSON_REQUIRED', 415);
  const length = req.headers['content-length'];
  require(length === undefined || /^\d+$/.test(length) && Number(length) <= limit, 'BODY_TOO_LARGE', 413);
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];
    const cleanup = () => { req.off('data', data); req.off('end', end); req.off('aborted', aborted); req.off('error', aborted); };
    const aborted = () => { cleanup(); reject(new AuthError('REQUEST_ABORTED')); };
    const data = chunk => {
      bytes += chunk.length;
      if (bytes > limit) {
        cleanup(); req.pause(); reject(new AuthError('BODY_TOO_LARGE', 413)); return;
      }
      chunks.push(chunk);
    };
    const end = () => {
      cleanup();
      try {
        const body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
        require(body !== null && typeof body === 'object' && !Array.isArray(body), 'INVALID_JSON');
        resolve(body);
      } catch { reject(new AuthError('INVALID_JSON')); }
    };
    req.on('data', data); req.once('end', end); req.once('aborted', aborted); req.once('error', aborted);
  });
}

function fields(body, required, optional = []) {
  require(required.every(name => Object.hasOwn(body, name)) && Object.keys(body).every(name => (required.includes(name) || optional.includes(name)) && typeof body[name] === 'string'), 'INVALID_FIELDS');
  return body;
}

function rateLimiter(limit, now) {
  let start = null, count = 0;
  return () => {
    const time = now();
    if (start === null || time >= start + windowMs) { start = time; count = 0; }
    count++;
    return { allowed: count <= limit, firstDenied: count === limit + 1 };
  };
}

function tokenOf(req) {
  const auth = req.headers.authorization ?? '';
  require(auth.startsWith('Bearer ') && tokenPattern.test(auth.slice(7)), 'UNAUTHENTICATED', 401);
  return auth.slice(7);
}

/** @param {{dataDir?:string,port?:number,host?:string,lan?:boolean,now?:()=>number,allowSyntheticPolicyActivation?:boolean,tls?:{keyPem:string,certPem:string},printerAdapter?:object}} options */
export async function startHub({ dataDir, port = 4320, host = loopback, lan = false, now = Date.now, allowSyntheticPolicyActivation = false, tls = null, printerAdapter = undefined } = {}) {
  const tlsEnabled = Boolean(tls && typeof tls.keyPem === 'string' && typeof tls.certPem === 'string');
  // Plaintext LAN is never allowed; non-loopback or lan:true requires explicit TLS key/cert.
  if ((host !== loopback || lan !== false) && !tlsEnabled) throw Error('HUB_LAN_DISABLED');
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('HUB_INVALID_PORT');
  const fingerprintSha256 = tlsEnabled ? certFingerprintSha256(tls.certPem) : null;
  assertSupportedNode();
  const clock = clockFrom(now);
  const store = openHubStore(dataDir);
  const identity = createIdentity(store, clock);
  const configuration = createConfiguration(clock, identity.auditMutation);
  const financial = createFinancialGovernance(clock, identity.auditMutation, { allowSyntheticPolicyActivation });
  const operations = createOperations(clock, identity.auditMutation);
  const inventory = createInventoryAndReports(clock, identity.auditMutation);
  const lanPairing = createLanPairing(clock, identity.auditMutation, fingerprintSha256);
  const printing = createPrinting(clock, identity.auditMutation, printerAdapter);
  const media = createMedia(clock, identity.auditMutation);
  const requests = rateLimiter(120, clock);
  const ceiling = rateLimiter(2400, clock);
  const operational = new Map();
  let operationalWindow = null;
  function operationLimit(session, read) {
    const time = clock();
    if (operationalWindow === null || time >= operationalWindow + windowMs) { operationalWindow = time; operational.clear(); }
    const key = (session.deviceId || session.userId) + (read ? ':read' : ':write');
    if (!operational.has(key)) operational.set(key, rateLimiter(read ? 600 : 120, clock));
    return operational.get(key);
  }
  const credentials = rateLimiter(12, clock);
  const inFlight = new Set();
  let server;
  let boundPort = port;

  async function enforceLimit(limit, res) {
    const result = limit();
    if (result.allowed) return true;
    if (result.firstDenied) await identity.record('RATE_LIMITED');
    respond(res, 429, { code: 'RATE_LIMITED' });
    return false;
  }

  async function handle(req, res) {
    let denial = 'REQUEST_DENIED', actor = null, publicCounted = false;
    try {
      if (!await enforceLimit(ceiling, res)) return;
      const publicRequest = !req.headers.authorization || /\/(login|pairing\/claim)(?:\?|$)/.test(req.url ?? '') || req.url === '/api/v1/bootstrap' || ['/api/v1/health','/api/v1/ready'].includes(req.url);
      if (publicRequest) { publicCounted = true; if (!await enforceLimit(requests, res)) return; }
      const allowedHosts = new Set([`${loopback}:${boundPort}`, `${host}:${boundPort}`]);
      requestBoundary(req, boundPort, { tlsEnabled, allowedHosts });
      if (req.method === 'GET' && ['/api/v1/health', '/api/v1/ready'].includes(req.url)) {
        const ready = (await identity.currentScope()).tenant_id !== null;
        return respond(res, req.url.endsWith('/ready') && !ready ? 503 : 200, {
          service: 'tavora-production-local-hub', identityReady: ready, operationalReady: false, transport: tlsEnabled ? 'LAN_TLS' : 'LOOPBACK_ONLY',
          ...(fingerprintSha256 ? { hubFingerprintSha256: fingerprintSha256 } : {}),
        });
      }
      if (req.url === '/api/v1/bootstrap' && req.method === 'POST') {
        denial = 'BOOTSTRAP_DENIED';
        if (!await enforceLimit(credentials, res)) return;
        const body = fields(await readJson(req), ['token','name','outletName','username','displayName','password','timezone','mode']);
        return respond(res, 201, await identity.bootstrap(body));
      }
      const [rawPath, rawQuery = ''] = (req.url ?? '').split('?');
      const route = scopedRoute.exec(rawPath);
      if (!route) throw new AuthError('NOT_FOUND', 404);
      const [, tenant, outlet, action] = route;
      const queryParams = new URLSearchParams(rawQuery);
      if (action === 'login' && req.method === 'POST') {
        denial = 'LOGIN_DENIED';
        if (!await enforceLimit(credentials, res)) return;
        const body = fields(await readJson(req), ['username','password'], ['deviceId','deviceSecret']);
        return respond(res, 200, await identity.login(tenant, outlet, body));
      }
      if (action === 'pairing/claim' && req.method === 'POST') {
        denial = 'AUTHORIZATION_DENIED';
        if (!await enforceLimit(credentials, res)) return;
        const body = fields(await readJson(req), ['code']);
        return respond(res, 201, await store.tx(tenant, q => lanPairing.claimPairing(q, tenant, outlet, body)));
      }
      denial = 'AUTHORIZATION_DENIED';
      const token = tokenOf(req);
      const proof = { id: req.headers['x-tavora-device-id'], secret: req.headers['x-tavora-device-secret'] };
      const session = await identity.authorize(tenant, outlet, token, proof);
      actor = session.userId;
      if (!await enforceLimit(operationLimit(session, req.method === 'GET'), res)) return;
      const scoped = fn => identity.withScope(tenant,outlet,token,proof,fn);
      if (req.method === 'GET') {
        if(action==='outlet')return respond(res,200,await scoped((q,s)=>configuration.readOutlet(q,s)));
        if(action==='customer-session')return respond(res,200,await scoped((q,s)=>operations.readCustomerSession(q,s)));
        if(action==='service-requests')return respond(res,200,await scoped((q,s)=>operations.listWorkspaceRecords(q,s,'SERVICE')));
        if(action==='held-carts')return respond(res,200,await scoped((q,s)=>operations.listWorkspaceRecords(q,s,'HELD')));
        if(action==='display-outlet')return respond(res,200,await scoped((q,s)=>configuration.readDisplayOutlet(q,s)));
        if(action==='catalog')return respond(res,200,await scoped((q,s)=>configuration.readCatalog(q,s)));
        if(action==='financial-config')return respond(res,200,await scoped((q,s)=>configuration.readFinancial(q,s)));
        const revision=/^(catalog|financial-config)\/versions\/([1-9][0-9]{0,15})$/.exec(action);
        if(revision){
          const version=Number(revision[2]);require(Number.isSafeInteger(version),'INVALID_VERSION');
          return respond(res,200,await scoped((q,s)=>revision[1]==='catalog'?configuration.readCatalog(q,s,version):configuration.readFinancial(q,s,version)));
        }
        if (action === 'me') return respond(res, 200, session);
        if (action === 'devices') return respond(res, 200, await identity.devices(tenant, outlet, token));
        if (action === 'audit') return respond(res, 200, await identity.audit(tenant, outlet, token));
        if (action === 'catalog/versions') return respond(res, 200, await scoped((q, s) => configuration.listCatalogVersions(q, s)));
        if (action === 'tables') return respond(res, 200, await scoped((q, s) => operations.listTables(q, s)));
        if (action === 'orders') return respond(res, 200, await scoped((q, s) => operations.listOrders(q, s, { status: queryParams.get('status'), tableId: queryParams.get('tableId'), details: queryParams.get('details') === 'true' })));
        if (action === 'shifts') return respond(res, 200, await scoped((q, s) => operations.listShifts(q, s, { status: queryParams.get('status') })));
        if (action === 'approvals') return respond(res, 200, await scoped((q, s) => operations.listApprovals(q, s, { status: queryParams.get('status') })));
        if (action === 'receipts') return respond(res, 200, await scoped((q, s) => operations.listReceipts(q, s)));
        if (action === 'printers') return respond(res, 200, await scoped((q, s) => printing.listPrinters(q, s)));
        if (action === 'print-jobs') return respond(res, 200, await scoped((q, s) => printing.listJobs(q, s, { status: queryParams.get('status'), printerId: queryParams.get('printerId') })));
        if (action === 'kitchen/tickets') return respond(res, 200, await scoped((q, s) => operations.listKitchenTickets(q, s, queryParams.get('station'))));
        if (action === 'inventory/ingredients') return respond(res, 200, await scoped((q, s) => inventory.listIngredients(q, s)));
        if (action === 'media') return respond(res, 200, await scoped((q, s) => media.listMedia(q, s)));
        if (action === 'catalog/meta') return respond(res, 200, await scoped((q, s) => media.listItemMeta(q, s)));
        if (action === 'branding') return respond(res, 200, await scoped((q, s) => media.readBranding(q, s)));
        const mediaRead = /^media\/([a-z0-9-]+)$/.exec(action);
        if (mediaRead && mediaKeyPattern.test(mediaRead[1])) {
          const img = await scoped((q, s) => media.readImage(q, s, mediaRead[1]));
          return respondBinary(res, 200, img.bytes, img.contentType);
        }
        const receiptRead = new RegExp(`^receipts/(${uuid})$`).exec(action);
        if (receiptRead) return respond(res, 200, await scoped((q, s) => operations.readReceipt(q, s, receiptRead[1])));
        const orderRead = new RegExp(`^orders/(${uuid})$`).exec(action);
        if (orderRead) return respond(res, 200, await scoped((q, s) => operations.readOrder(q, s, orderRead[1])));
        const reportRead = /^reports\/([a-z-]+)$/.exec(action);
        if (reportRead) {
          const parseOptMs = k => { const v = queryParams.get(k); if (v === null) return null; require(/^\d+$/.test(v), 'INVALID_NUMBER'); return Number(v); };
          return respond(res, 200, await scoped((q, s) => inventory.report(q, s, reportRead[1], { fromMs: parseOptMs('fromMs'), toMs: parseOptMs('toMs') })));
        }
      }
      if (req.method === 'POST') {
        const mutations = {
          outlet: configuration.saveOutlet,
          catalog: configuration.saveCatalog,
          'catalog/import-csv': configuration.importCatalogCsv,
          'catalog/quote': configuration.quoteCatalog,
          'orders/quote': operations.quoteOrder,
          'customer-session': operations.updateCustomerSession,
          'service-requests': operations.createServiceRequest,
          'service-requests/resolve': (q,s,b)=>operations.finishWorkspaceRecord(q,s,b,'SERVICE','RESOLVED'),
          'held-carts': (q,s,b)=>operations.holdWorkspaceCart(q,s,b),
          'held-carts/recall': (q,s,b)=>operations.finishWorkspaceRecord(q,s,b,'HELD','RECALLED'),
          'held-carts/discard': (q,s,b)=>operations.finishWorkspaceRecord(q,s,b,'HELD','DISCARDED'),
          'catalog/meta': media.saveItemMeta,
          branding: media.saveBranding,
          'media/upload': media.uploadImage,
          'financial-config': configuration.saveFinancial,
          'financial-config/approve': financial.approveFinancial,
          'financial-config/activate': financial.activateFinancialWithApproval,
          tables: operations.saveTable,
          'shifts/open': operations.openShift,
          orders: operations.createOrder,
          'orders/merge': operations.mergeOrders,
          'inventory/ingredients': inventory.saveIngredient,
          'inventory/recipes': inventory.saveRecipe,
          'inventory/waste': inventory.recordWaste,
          'inventory/stock-count': inventory.recordStockCount,
          'pairing/issue': lanPairing.issuePairing,
          printers: printing.savePrinter,
          'print-jobs': printing.queueJob,
        };
        if (Object.hasOwn(mutations, action)) {
          const limit = action === 'media/upload' ? 12 * 1024 * 1024 : (action === 'catalog' || action === 'catalog/import-csv') ? 262144 : maxBody;
          const body = await readJson(req, limit);
          return respond(res, 200, await scoped((q, s) => mutations[action](q, s, body)));
        }
        const mediaDel = new RegExp(`^media/(${uuid})/delete$`).exec(action);
        if (mediaDel) {
          await readJson(req);
          return respond(res, 200, await scoped((q, s) => media.deleteImage(q, s, mediaDel[1])));
        }
        const shiftAction = new RegExp(`^shifts/(${uuid})/(cash-movement|handover|close)$`).exec(action);
        if (shiftAction) {
          const body = await readJson(req);
          const fn = shiftAction[2] === 'cash-movement' ? operations.cashMovement : shiftAction[2] === 'handover' ? operations.handoverShift : operations.closeShift;
          return respond(res, 200, await scoped((q, s) => fn(q, s, shiftAction[1], body)));
        }
        const orderAction = new RegExp(`^orders/(${uuid})/(items|hold|recall|send-kitchen|serve|request-bill|approvals|split|pay|refund)$`).exec(action);
        if (orderAction) {
          const body = await readJson(req);
          const [, oid, op] = orderAction;
          const handlers = {
            items: (q, s) => operations.addOrderItems(q, s, oid, body),
            hold: (q, s) => operations.holdOrRecallOrder(q, s, oid, true),
            recall: (q, s) => operations.holdOrRecallOrder(q, s, oid, false),
            'send-kitchen': (q, s) => operations.sendToKitchen(q, s, oid, body),
            serve: (q, s) => operations.serveOrder(q, s, oid),
            'request-bill': (q, s) => operations.requestBill(q, s, oid, body),
            approvals: (q, s) => operations.requestApproval(q, s, oid, body),
            split: (q, s) => operations.splitOrder(q, s, oid, body),
            pay: (q, s) => operations.settlePayment(q, s, oid, body),
            refund: (q, s) => operations.executeRefund(q, s, oid, body),
          };
          return respond(res, 200, await scoped(handlers[op]));
        }
        const approveDecision = new RegExp(`^approvals/(${uuid})/decide$`).exec(action);
        if (approveDecision) {
          const body = await readJson(req);
          return respond(res, 200, await scoped((q, s) => operations.decideApproval(q, s, approveDecision[1], body)));
        }
        const ticketAction = new RegExp(`^kitchen/tickets/(${uuid})/(start|complete)$`).exec(action);
        if (ticketAction) {
          await readJson(req);
          const fn = ticketAction[2] === 'start' ? operations.startKitchenTicket : operations.completeKitchenTicket;
          return respond(res, 200, await scoped((q, s) => fn(q, s, ticketAction[1])));
        }
        const ticketItemReady = new RegExp(`^kitchen/tickets/(${uuid})/items/(${uuid})/ready$`).exec(action);
        if (ticketItemReady) {
          await readJson(req);
          return respond(res, 200, await scoped((q, s) => operations.markTicketItemReady(q, s, ticketItemReady[1], ticketItemReady[2])));
        }
        const invRev = new RegExp(`^inventory/movements/(${uuid})/reverse$`).exec(action);
        if (invRev) {
          const body = await readJson(req);
          return respond(res, 200, await scoped((q, s) => inventory.reverseMovement(q, s, invRev[1], body)));
        }
        const devReplace = new RegExp(`^devices/(${uuid})/replace$`).exec(action);
        if (devReplace) {
          const body = await readJson(req);
          return respond(res, 200, await scoped((q, s) => lanPairing.replaceDevice(q, s, devReplace[1], body)));
        }
        const printerOp = /^printers\/([a-zA-Z0-9_-]+)\/(diagnose|cash-drawer)$/.exec(action);
        if (printerOp) {
          const body = await readJson(req);
          const fn = printerOp[2] === 'diagnose' ? (q, s) => printing.diagnosePrinter(q, s, printerOp[1]) : (q, s) => printing.openCashDrawer(q, s, printerOp[1], body);
          return respond(res, 200, await scoped(fn));
        }
        const printJobOp = new RegExp(`^print-jobs/(${uuid})/(dispatch|reprint)$`).exec(action);
        if (printJobOp) {
          const body = await readJson(req);
          const fn = printJobOp[2] === 'dispatch' ? (q, s) => printing.dispatchJob(q, s, printJobOp[1]) : (q, s) => printing.authorizeReprint(q, s, printJobOp[1], body);
          return respond(res, 200, await scoped(fn));
        }
        if (action === 'logout') {
          fields(await readJson(req), []);
          return respond(res, 200, await identity.logout(tenant, token));
        }
        if (action === 'devices/enroll') {
          const body = fields(await readJson(req), ['name','kind']);
          return respond(res, 201, await identity.enroll(tenant, outlet, token, body));
        }
        if (action === 'users') {
          const body = fields(await readJson(req), ['username','name','password','role']);
          return respond(res, 201, await identity.createUser(tenant, outlet, token, body));
        }
        const device = revokeDeviceRoute.exec(action)?.[1];
        if (device) {
          fields(await readJson(req), []);
          return respond(res, 200, await identity.revokeDevice(tenant, outlet, token, device));
        }
        const user = revokeUserRoute.exec(action)?.[1];
        if (user) {
          fields(await readJson(req), []);
          return respond(res, 200, await identity.revokeAccess(tenant, outlet, token, user));
        }
      }
      denial = 'REQUEST_DENIED';
      throw new AuthError('NOT_FOUND', 404);
    } catch (error) {
      // The response and audit never echo input, tokens, request URLs, credentials or stack traces.
      if (error instanceof AuthError) {
        if (!actor && !publicCounted && !await enforceLimit(requests, res)) return;
        try { await identity.record(denial, actor); }
        catch { return respond(res, 503, { code: 'HUB_UNAVAILABLE' }); }
        return respond(res, error.status, { code: error.code });
      }
      return respond(res, 503, { code: 'HUB_UNAVAILABLE' });
    }
  }

  try {
    await identity.invalidateRestartSessions();
    const serverOpts = { maxHeaderSize: 8192, headersTimeout: 5000, requestTimeout: 10_000, connectionsCheckingInterval: 1000 };
    const onRequest = (req, res) => {
      // Client disconnects may emit errors even after the body reader has finished.
      req.on('error', () => {});
      res.on('error', () => {});
      const task = handle(req, res);
      inFlight.add(task);
      task.then(() => inFlight.delete(task), () => { inFlight.delete(task); res.destroy(); });
    };
    server = tlsEnabled
      ? createHttpsServer({ ...serverOpts, key: tls.keyPem, cert: tls.certPem, minVersion: 'TLSv1.3' }, onRequest)
      : createServer(serverOpts, onRequest);
    server.maxConnections = 32;
    server.keepAliveTimeout = 1000;
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, host, () => { server.off('error', reject); resolve(); });
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('HUB_BIND_FAILED');
    boundPort = address.port;
    let closing;
    return {
      base: `${tlsEnabled ? 'https' : 'http'}://${host === '0.0.0.0' ? loopback : host}:${boundPort}`,
      fingerprintSha256,
      async getScope() {
        return store.tx(null, async q => {
          const p = await q.get('SELECT tenant_id,outlet_id FROM hub_profile WHERE singleton=1');
          return p?.tenant_id ? { identityReady: true, tenantId: p.tenant_id, outletId: p.outlet_id } : { identityReady: false };
        });
      },
      close() {
        closing ??= (async () => {
          await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
          await Promise.allSettled([...inFlight]);
          await store.close();
        })();
        return closing;
      },
    };
  } catch (error) {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    await store.close();
    throw error;
  }
}
