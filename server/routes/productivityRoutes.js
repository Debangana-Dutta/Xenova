const express = require('express');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const router = express.Router();

const {
  getHeatmap,
  getFocusSessions,
  createFocusSession,
  getActivities,
  createActivity,
  updateActivity,
  deleteActivity,
  getProductivitySummary,
} = require('../controllers/productivityController');
const subjects = require('../controllers/subjectController');
const blocks = require('../controllers/blockController');
const prefs = require('../controllers/preferenceController');
const growth = require('../controllers/growthController');
const timerEvent = require('../controllers/timerController');
const { protect } = require('../middleware/authMiddleware');

// --- Multer configuration for certificate/document uploads ---------------

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
];

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = crypto.randomBytes(8).toString('hex');
    const ext = path.extname(file.originalname);
    cb(null, `certificate-${Date.now()}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const err = new Error('Only PDF, PNG, JPG and WEBP files are allowed');
    err.status = 400; // a client mistake, not a server fault
    cb(err, false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
});

router.use(protect);

router.route('/subjects').get(subjects.list).post(subjects.create);
router.route('/subjects/:id').put(subjects.update).delete(subjects.remove);
router.route('/blocks').get(blocks.list).post(blocks.create);
router.route('/blocks/:id').put(blocks.update).delete(blocks.remove);
router.route('/preferences').get(prefs.get).put(prefs.save);
router.route('/growth').get(growth.get).put(growth.character);
router.post('/growth/discover', growth.discover);
router.post('/timer', timerEvent);
router.get('/heatmap', getHeatmap);
router.get('/summary', getProductivitySummary);

router.route('/focus-sessions').get(getFocusSessions).post(createFocusSession);

router.route('/activities').get(getActivities).post(upload.single('certificate'), createActivity);

router
  .route('/activities/:id')
  .put(upload.single('certificate'), updateActivity)
  .delete(deleteActivity);

module.exports = router;
