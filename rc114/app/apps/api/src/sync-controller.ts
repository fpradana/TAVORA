import {Controller,Post,Get,Body,Param,Headers,Query,HttpException,HttpCode} from '@nestjs/common';
import {AuthService,AuthError} from '@tavora/auth-core';import {SyncService} from '@tavora/sync-core';import {authDb} from './auth-db';
const sync=new SyncService(new AuthService(authDb));
const bearer=(s:string)=>typeof s==='string'&&s.startsWith('Bearer ')?s.slice(7):'';
async function call(fn:()=>Promise<unknown>){try{return await fn();}catch(e){if(e instanceof AuthError)throw new HttpException({code:e.code},e.status);throw new HttpException({code:'SYNC_UNAVAILABLE'},503);}}
@Controller('sync/:t') export class SyncController {
 @Post('register') @HttpCode(200) register(@Param('t') t:string,@Headers('authorization') a:string,@Body() b:{publicKey?:unknown}){return call(()=>sync.register(t,bearer(a),b?.publicKey));}
 @Post('push') @HttpCode(200) push(@Param('t') t:string,@Headers('authorization') a:string,@Body() b:{events?:unknown}){return call(()=>sync.push(t,bearer(a),b?.events));}
 @Get('pull') pull(@Param('t') t:string,@Headers('authorization') a:string,@Query('after') after?:string,@Query('limit') limit?:string){return call(()=>sync.pull(t,bearer(a),after===undefined?0:Number(after),limit===undefined?50:Number(limit)));}
}
