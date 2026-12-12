import { cloudError } from "../../../data/cloud-runtime";
import { fail,jsonBody,reply,requireSameOrigin } from "../../../data/db";
import { stagingSupabase } from "../../../data/supabase-client";
export async function POST(request:Request) {
  try {
    requireSameOrigin(request);
    const fields=await jsonBody(request,8192),cloud=await stagingSupabase();
    const result=await cloud.rpc("release_support_reply",{p_ticket:fields.ticket,p_body:fields.message});
    if(result.error) cloudError(result.error);
    return reply({ok:true});
  }catch(error){return fail(error);}
}
