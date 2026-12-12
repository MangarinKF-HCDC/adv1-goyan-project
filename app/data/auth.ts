import { connection } from 'next/server';
import { RequestError } from './db';
import { cloudUser } from './cloud-runtime';
import type { Role } from './types';
export async function getUser(){await connection();return cloudUser();}
export async function requireUser(role?:Role){const user=await getUser();if(!user)throw new RequestError('Sign in to continue.',401);if(role&&user.role!==role)throw new RequestError('This request requires a '+role+' account.',403);return user;}
