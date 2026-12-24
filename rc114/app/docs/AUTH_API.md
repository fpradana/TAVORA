# Identity API source contract (DEV 0.07)
Base `/api/v1/identity`; `:t` tenant UUID, `:o` outlet UUID, `:u` user UUID, `:d` device UUID. Bearer session token on protected calls, never in URL or logs. JSON body; 400 input invalid, 401 session/credentials invalid, 403 forbidden, 404 target missing, 409 duplicate, 503 unavailable.

| Method | Path | Body / response | Authorization |
|---|---|---|---|
| POST | /provision | name,outletName,username,displayName,password -> tenantId,outletId,userId | setup token (operator only) |
| POST | /:t/login | outletId,username,password,[deviceId,deviceSecret] -> token,session | credentials |
| GET | /:t/me | session | valid session |
| POST | /:t/logout | ok | valid session |
| GET | /:t/company | profile | valid session |
| PATCH | /:t/company | name | owner admin |
| GET | /:t/outlets | scoped list | valid session |
| POST | /:t/outlets | name,code,mode | owner admin |
| PATCH | /:t/outlets/:o | name | owner/assigned manager admin |
| GET | /:t/outlets/:o/users | scoped employee list | owner/assigned manager admin |
| POST | /:t/outlets/:o/users | name,username,password,role | owner/assigned manager admin |
| PATCH | /:t/outlets/:o/users/:u/role | role | scoped administrator, protected roles |
| DELETE | /:t/outlets/:o/users/:u | ok | scoped access removal, not user deletion |
| GET | /:t/outlets/:o/devices | list without key | owner/assigned manager admin |
| POST | /:t/outlets/:o/devices | name,kind -> id,secret,kind (secret one time) | scoped administrator |
| POST | /:t/outlets/:o/devices/:d/revoke | ok | scoped administrator |
| GET | /:t/outlets/:o/audit | 100 latest scoped audit events | owner/assigned manager/finance |

Desktop service tests cover business behavior; Nest HTTP binding and PostgreSQL runtime have not been exercised. Full OpenAPI reconciliation with DEV 0.03 and field-level error envelope are future tasks. Admin web proxy omits provision, fixed path and same-origin mutations, no direct external URL.
