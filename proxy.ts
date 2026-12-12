import { NextRequest, NextResponse } from "next/server";
export function proxy(request:NextRequest) {
 const path=request.nextUrl.pathname;
 if(/^\/(?:demo|staging|fixtures|\.goyan)(?:\/|$)/i.test(path)||/^\/api\/(?:demo|staging)(?:\/|$)/i.test(path)||path.startsWith('/public/demo/'))
  return new NextResponse(null,{status:404,headers:{'Cache-Control':'no-store'}});
 return NextResponse.next();
}
