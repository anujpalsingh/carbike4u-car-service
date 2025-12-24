import express from 'express';
const router = express.Router();
import {generateUrl} from '../../../controllers/imageUploadControllers/imageUploadController.js';
router.post('/get-upload-url',generateUrl);

export default router;