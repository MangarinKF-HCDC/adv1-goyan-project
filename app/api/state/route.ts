import { createHash } from 'node:crypto';
import { fail,jsonBody,reply,RequestError,requireSameOrigin } from '../../data/db';
import { cloudApply,cloudReserve,cloudState,cloudUser } from '../../data/cloud-runtime';
export async function GET(request:Request){try{const body=JSON.stringify(await cloudState()),tag='W/"'+createHash('sha256').update(body).digest('base64url')+'"',headers={'Cache-Control':'private, no-store','Content-Type':'application/json',ETag:tag};if(request.headers.get('if-none-match')===tag)return new Response(null,{status:304,headers});return new Response(body,{headers});}catch(e){return fail(e);}}
async function owner(request:Request){const user=await cloudUser();if(!user||request.headers.get('x-goyan-account')!==user.id)throw new RequestError('Sign in again.',401);return user;}
export async function PATCH(request:Request){try{requireSameOrigin(request);await owner(request);return reply(await cloudApply(await jsonBody(request)));}catch(e){return fail(e);}}
export async function POST(request:Request){try{requireSameOrigin(request);await owner(request);const result=await cloudReserve(await jsonBody(request,16384));return reply({...result,state:'state' in result?result.state:await cloudState()});}catch(e){return fail(e);}}
