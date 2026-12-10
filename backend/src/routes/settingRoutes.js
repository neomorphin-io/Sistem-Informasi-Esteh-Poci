const express = require('express');
const settingController = require('../controllers/settingController');
const { authenticate, authorizeRoles } = require('../middlewares/authMiddleware');
const { uploadImage, resolveUploadedFileUrl } = require('../middlewares/uploadMiddleware');
const { sendSuccess } = require('../utils/apiResponse');

const router = express.Router();

router.use(authenticate);

router.get('/', settingController.getSettings);
router.put(
  '/',
  authorizeRoles('OWNER'),
  uploadImage.single('logo'),
  settingController.updateSettings
);
router.post(
  '/upload',
  authorizeRoles('OWNER', 'ADMIN'),
  uploadImage.single('image'),
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Tidak ada file gambar yang diunggah.' });
    }
    return sendSuccess(res, { url: resolveUploadedFileUrl(req.file) }, 'Gambar berhasil diunggah.');
  }
);

module.exports = router;
