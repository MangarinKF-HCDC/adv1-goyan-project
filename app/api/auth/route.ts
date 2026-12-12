import { getUser } from '../../data/auth';
import { cloudAuth } from '../../data/cloud-auth';
import { fail,jsonBody,reply,requireSameOrigin } from '../../data/db';
export async function GET(){try{return reply({user:await getUser()});}catch(e){return fail(e);}}
export async function POST(request:Request){try{requireSameOrigin(request);return reply(await cloudAuth(await jsonBody(request,16384),request));}catch(e){return fail(e);}}
