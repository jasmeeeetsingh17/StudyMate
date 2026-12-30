import 'server-only';
import { cookies } from 'next/headers';
import { COOKIE, findUser } from './auth';
import { getDb } from './db';

// For pages: the signed-in student, or null.
export const currentUser = async () => {
    const token = (await cookies()).get(COOKIE)?.value;
    return token ? findUser(await getDb(), token) : null;
};
