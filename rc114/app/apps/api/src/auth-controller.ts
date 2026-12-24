import {Body,Controller,Delete,Get,Headers,HttpCode,HttpException,Param,Patch,Post} from '@nestjs/common';import {AuthError,AuthService,constantEqual} from '@tavora/auth-core';import {authDb} from './auth-db';
const svc=new AuthService(authDb);
const body=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new AuthError('INVALID_BODY');return v as Record<string,unknown>;};
const bearer=(v:unknown)=>typeof v==='string'&&v.startsWith('Bearer ')?v.slice(7):'';
async function call<T>(fn:()=>Promise<T>){try{return await fn();}catch(e){if(e instanceof AuthError)throw new HttpException({code:e.code},e.status);console.error('Auth operation failed',e instanceof Error?e.name:'unknown');throw new HttpException({code:'SERVICE_UNAVAILABLE'},503);}}
@Controller('identity') export class IdentityController {
 @Post('provision') provision(@Headers('x-setup-token') setup:string,@Body() b:unknown){return call(async()=>{const expected=process.env.TAVORA_SETUP_TOKEN;if(!expected||expected.length<32||!constantEqual(setup,expected))throw new AuthError('PROVISIONING_DISABLED_OR_DENIED',403);return svc.provision(body(b));});}
 @Post(':t/login') @HttpCode(200) login(@Param('t') t:string,@Body() b:unknown){return call(()=>svc.login(t,body(b)));}
 @Get(':t/me') me(@Param('t') t:string,@Headers('authorization') a:string){return call(()=>svc.me(t,bearer(a)));}
 @Post(':t/logout') @HttpCode(200) logout(@Param('t') t:string,@Headers('authorization') a:string){return call(()=>svc.logout(t,bearer(a)));}
 @Get(':t/company') company(@Param('t') t:string,@Headers('authorization') a:string){return call(()=>svc.company(t,bearer(a)));}
 @Patch(':t/company') changeCompany(@Param('t') t:string,@Headers('authorization') a:string,@Body() b:unknown){return call(()=>svc.updateCompany(t,bearer(a),body(b)));}
 @Get(':t/outlets') outlets(@Param('t') t:string,@Headers('authorization') a:string){return call(()=>svc.outlets(t,bearer(a)));}
 @Post(':t/outlets') createOutlet(@Param('t') t:string,@Headers('authorization') a:string,@Body() b:unknown){return call(()=>svc.createOutlet(t,bearer(a),body(b)));}
 @Patch(':t/outlets/:o') updateOutlet(@Param('t') t:string,@Param('o') o:string,@Headers('authorization') a:string,@Body() b:unknown){return call(()=>svc.updateOutlet(t,bearer(a),o,body(b)));}
 @Get(':t/outlets/:o/users') users(@Param('t') t:string,@Param('o') o:string,@Headers('authorization') a:string){return call(()=>svc.users(t,bearer(a),o));}
 @Post(':t/outlets/:o/users') user(@Param('t') t:string,@Param('o') o:string,@Headers('authorization') a:string,@Body() b:unknown){return call(()=>svc.createUser(t,bearer(a),o,body(b)));}
 @Patch(':t/outlets/:o/users/:u/role') role(@Param('t') t:string,@Param('o') o:string,@Param('u') u:string,@Headers('authorization') a:string,@Body() b:unknown){return call(()=>svc.setRole(t,bearer(a),o,u,body(b).role));}
 @Delete(':t/outlets/:o/users/:u') remove(@Param('t') t:string,@Param('o') o:string,@Param('u') u:string,@Headers('authorization') a:string){return call(()=>svc.removeAccess(t,bearer(a),o,u));}
 @Get(':t/outlets/:o/devices') devices(@Param('t') t:string,@Param('o') o:string,@Headers('authorization') a:string){return call(()=>svc.devices(t,bearer(a),o));}
 @Post(':t/outlets/:o/devices') enroll(@Param('t') t:string,@Param('o') o:string,@Headers('authorization') a:string,@Body() b:unknown){return call(()=>svc.enroll(t,bearer(a),o,body(b)));}
 @Post(':t/outlets/:o/devices/:d/revoke') @HttpCode(200) revoke(@Param('t') t:string,@Param('o') o:string,@Param('d') d:string,@Headers('authorization') a:string){return call(()=>svc.revoke(t,bearer(a),o,d));}
 @Get(':t/outlets/:o/audit') audit(@Param('t') t:string,@Param('o') o:string,@Headers('authorization') a:string){return call(()=>svc.auditList(t,bearer(a),o));}
}
