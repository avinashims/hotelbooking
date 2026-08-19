const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { register, login, me } = require('../controllers/authController');
const { updateMe, joinWizard } = require('../controllers/userController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validate,
  register
);

router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  login
);

router.get('/me', protect, me);
router.patch('/me', protect, updateMe);
router.post('/wizard', protect, joinWizard);

router.post(
  '/register-partner',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validate,
  async (req, res, next) => {
    req.body.role = 'partner';
    return require('../controllers/authController').register(req, res, next);
  }
);

module.exports = router;
