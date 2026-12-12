import { randomUUID } from "node:crypto";
import { requireUser } from "./auth";
import { documentFile } from "./files";
import { cloudError } from "./cloud-runtime";
import { stagingSupabase } from "./supabase-client";
import { formBody, reply, RequestError } from "./db";
import { email, text } from "./input";
import { supportTopics } from "./support-topics";

export async function cloudVerification(request: Request) {
  const user = await requireUser("business");
  const cloud = await stagingSupabase();
  if (request.method === "DELETE") {
    const result = await cloud.rpc("release_withdraw_files");
    if (result.error) cloudError(result.error);
    return reply({ok:true});
  }
  if (request.method === "POST") {
    const form = await formBody(request,10*1024*1024+16384);
    const files = {permit:await documentFile(form.get("permit")),governmentId:await documentFile(form.get("governmentId"))};
    const id = randomUUID(), metadata: Record<string,{path:string;name:string}> = {};
    for(const [kind,file] of Object.entries(files)) {
      const path = `${user.id}/verification/${id}/${kind}`;
      const result = await cloud.storage.from("goyan-private").upload(path,file.bytes,{contentType:file.mime,upsert:false});
      if(result.error) throw new RequestError("Private upload failed. Retry both files.",503);
      metadata[kind]={path,name:file.name};
    }
    const result = await cloud.rpc("release_submit_files",{p_id:id,p_files:metadata});
    if(result.error) cloudError(result.error);
    return reply({id},201);
  }
  const result = await cloud.rpc("release_files");
  if(result.error) cloudError(result.error);
  const files = result.data as Record<string,{path:string;name:string}>;
  const kind = new URL(request.url).searchParams.get("document");
  if(kind===null) return reply(Object.fromEntries(Object.entries(files).map(([k,v])=>[k,{name:v.name}])));
  const file = files[kind];
  if(!file) throw new RequestError("Document not found.",404);
  const download = await cloud.storage.from("goyan-private").download(file.path);
  if(download.error || !download.data) throw new RequestError("Document unavailable.",404);
  return new Response(download.data,{headers:{"Cache-Control":"private, no-store","Content-Type":download.data.type,
    "X-Content-Type-Options":"nosniff","Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(file.name).replace(/['()*!]/g,c=>"%"+c.charCodeAt(0).toString(16))}});
}

export async function cloudSupport(request:Request) {
  const user = await requireUser();
  const cloud = await stagingSupabase();
  const form = await formBody(request,5*1024*1024+65536);
  const name=text(form.get("name"),80),address=email(form.get("email")),topic=text(form.get("topic"),50),body=text(form.get("message"),1000);
  if(!supportTopics.some(t=>t===topic)) throw new RequestError("Choose a support topic.");
  const id=randomUUID(), attachment=form.get("attachment");
  let metadata: {path:string;name:string}|null=null;
  if(attachment instanceof File && attachment.size) {
    const file=await documentFile(attachment),path=`${user.id}/support/${id}/attachment`;
    const upload=await cloud.storage.from("goyan-private").upload(path,file.bytes,{contentType:file.mime,upsert:false});
    if(upload.error) throw new RequestError("Attachment upload failed.",503);
    metadata={path,name:file.name};
  }
  const result=await cloud.rpc("release_support",{p_subject:topic,p_body:`${name} <${address}>\n${body}`,p_id:id,p_file:metadata});
  if(result.error) cloudError(result.error);
  return reply({id:result.data},201);
}
