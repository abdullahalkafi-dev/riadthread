import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import { UPLOAD_LIMITS, assignMediaInput, mediaListQuery, mediaProductParams, moveMediaInput, objectId, updateMediaInput, updateProductLinkInput } from '@riad/shared';
import { requireAuth } from '../../middlewares/auth';
import { csrfGuard } from '../../middlewares/csrf';
import { limiters } from '../../middlewares/rateLimit';
import { validateRequest } from '../../middlewares/validateRequest';
import * as controller from './media.controller';

const dir = join(tmpdir(), 'riad-uploads');
mkdirSync(dir, { recursive: true });

// Uploads are streamed to a temporary file, never held in memory.
const upload = multer({
  storage: multer.diskStorage({ destination: dir, filename: (_req, _file, cb) => cb(null, randomUUID()) }),
  limits: { fileSize: UPLOAD_LIMITS.video.maxBytes, files: 1 },
});

const idParams = z.object({ id: objectId });

export const mediaRouter = Router();
mediaRouter.use(requireAuth);

mediaRouter.get('/', validateRequest({ query: mediaListQuery }), controller.list);
// Fixed paths come before the /:id routes.
mediaRouter.post('/assign', csrfGuard, validateRequest({ body: assignMediaInput }), controller.assign);
mediaRouter.get('/:id', validateRequest({ params: idParams }), controller.get);
mediaRouter.get('/:id/usage', validateRequest({ params: idParams }), controller.usage);
mediaRouter.post('/', csrfGuard, limiters.upload(), upload.single('file'), controller.upload);
mediaRouter.post('/:id/replace', csrfGuard, limiters.upload(), validateRequest({ params: idParams }), upload.single('file'), controller.replace);
mediaRouter.post('/:id/move', csrfGuard, validateRequest({ params: idParams, body: moveMediaInput }), controller.move);
mediaRouter.patch('/:id/products/:productId', csrfGuard, validateRequest({ params: mediaProductParams, body: updateProductLinkInput }), controller.updateLink);
mediaRouter.delete('/:id/products/:productId', csrfGuard, validateRequest({ params: mediaProductParams }), controller.removeLink);
mediaRouter.post('/:id/retry', csrfGuard, validateRequest({ params: idParams }), controller.retry);
mediaRouter.patch('/:id', csrfGuard, validateRequest({ params: idParams, body: updateMediaInput }), controller.update);
mediaRouter.delete('/:id', csrfGuard, validateRequest({ params: idParams }), controller.remove);
