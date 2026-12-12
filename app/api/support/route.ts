import { cloudSupport } from '../../data/cloud-files';
import { fail,requireSameOrigin } from '../../data/db';
export async function POST(request:Request){try{requireSameOrigin(request);return await cloudSupport(request);}catch(e){return fail(e);}}
