import { userRoute } from '@/server/http';
import { loadWorkspace } from '@/server/workspace';

export const GET = userRoute({}, ({ db, user }) => loadWorkspace(db, user));
