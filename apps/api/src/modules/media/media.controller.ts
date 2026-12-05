import type { Request, Response } from 'express';
import type { AssignMediaInput, MediaListQuery, MoveMediaInput, UpdateMediaInput, UpdateProductLinkInput } from '@riad/shared';
import { AppError } from '../../utils/AppError';
import { pageMeta, sendResponse } from '../../utils/sendResponse';
import * as library from './media.library.service';
import * as service from './media.service';
import { usageDetail } from './media.usage';

const idOf = (req: Request) => (req.validated.params as { id: string }).id;
const linkParams = (req: Request) => req.validated.params as { id: string; productId: string };

export async function upload(req: Request, res: Response) {
  if (!req.file) throw AppError.badRequest('Choose a file to upload');
  const media = await service.createFromUpload(req.file, req.auth!.userId);
  sendResponse(res, media, { status: 202, message: 'Upload received. Processing has started' });
}

export async function list(req: Request, res: Response) {
  const q = req.validated.query as MediaListQuery;
  const { items, total, counts } = await service.listMedia(q);
  sendResponse(res, items, { meta: { ...pageMeta(total, q.page, q.limit), counts } });
}

export async function get(req: Request, res: Response) {
  sendResponse(res, await service.getMedia(idOf(req)));
}

export async function usage(req: Request, res: Response) {
  sendResponse(res, await usageDetail(idOf(req)));
}

export async function retry(req: Request, res: Response) {
  sendResponse(res, await service.retryProcessing(idOf(req)), { message: 'Processing restarted' });
}

export async function replace(req: Request, res: Response) {
  if (!req.file) throw AppError.badRequest('Choose a file to upload');
  const media = await service.replaceFromUpload(idOf(req), req.file);
  sendResponse(res, media, { status: 202, message: 'New file received. The current photo stays live until it is ready' });
}

export async function update(req: Request, res: Response) {
  const { isEnhanced } = req.validated.body as UpdateMediaInput;
  sendResponse(res, await service.setImageOrigin(idOf(req), isEnhanced), { message: 'Saved' });
}

export async function remove(req: Request, res: Response) {
  await service.deleteMedia(idOf(req));
  sendResponse(res, null, { message: 'File deleted' });
}

export async function assign(req: Request, res: Response) {
  const result = await library.assignMedia(req.validated.body as AssignMediaInput);
  sendResponse(res, result, { message: 'Photos placed on the product' });
}

export async function updateLink(req: Request, res: Response) {
  const { id, productId } = linkParams(req);
  sendResponse(res, await library.updateProductLink(id, productId, req.validated.body as UpdateProductLinkInput), { message: 'Saved' });
}

export async function removeLink(req: Request, res: Response) {
  const { id, productId } = linkParams(req);
  await library.removeProductLink(id, productId);
  sendResponse(res, null, { message: 'Photo taken off the product' });
}

export async function move(req: Request, res: Response) {
  sendResponse(res, await library.moveMedia(idOf(req), req.validated.body as MoveMediaInput), { message: 'Photo moved' });
}
