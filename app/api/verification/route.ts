import { cloudVerification } from '../../data/cloud-files';
import { fail,requireSameOrigin } from '../../data/db';
export async function GET(request:Request){try{return await cloudVerification(request);}catch(e){return fail(e);}}
export async function POST(request:Request){try{requireSameOrigin(request);return await cloudVerification(request);}catch(e){return fail(e);}}
export async function DELETE(request:Request){try{requireSameOrigin(request);return await cloudVerification(request);}catch(e){return fail(e);}}
