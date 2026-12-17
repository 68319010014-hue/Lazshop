const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validate email address input.
 * @param {string} email
 * @returns {string|null} Thai error message or null if valid.
 */
export function validateEmail(email) {
  const trimmed = (email || '').trim();
  if (!trimmed) {
    return 'กรุณากรอกอีเมล';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'รูปแบบอีเมลไม่ถูกต้อง (เช่น example@email.com)';
  }
  return null;
}

/**
 * Validate password input (required, minimum 6 characters).
 * @param {string} password
 * @returns {string|null} Thai error message or null if valid.
 */
export function validatePassword(password) {
  if (!password || password.trim().length === 0) {
    return 'กรุณากรอกรหัสผ่าน';
  }
  if (password.length < 6) {
    return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
  }
  return null;
}

/**
 * Validate login form fields.
 * @param {{ email: string, password: string }} values
 * @returns {{ isValid: boolean, errors: { email?: string, password?: string } }}
 */
export function validateLoginForm({ email, password }) {
  const errors = {};
  const emailError = validateEmail(email);
  const passwordError = validatePassword(password);

  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validate registration form fields.
 * @param {{ name: string, email: string, password: string, confirmPassword: string }} values
 * @returns {{ isValid: boolean, errors: { name?: string, email?: string, password?: string, confirmPassword?: string } }}
 */
export function validateRegisterForm({
  name,
  email,
  password,
  confirmPassword,
}) {
  const errors = {};

  if (!name || !name.trim()) {
    errors.name = 'กรุณากรอกชื่อ-นามสกุล';
  }

  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;

  const passwordError = validatePassword(password);
  if (passwordError) errors.password = passwordError;

  if (!confirmPassword) {
    errors.confirmPassword = 'กรุณายืนยันรหัสผ่าน';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validate seller product form inputs (name, price > 0, stock >= 0).
 * @param {{ name: string, price: string|number, stock: string|number }} values
 * @returns {{ isValid: boolean, errors: { name?: string, price?: string, stock?: string } }}
 */
export function validateSellerProductForm({ name, price, stock }) {
  const errors = {};

  if (!name || !String(name).trim()) {
    errors.name = 'กรุณากรอกชื่อสินค้า';
  }

  const parsedPrice = Number(price);
  if (
    price === '' ||
    price === null ||
    price === undefined ||
    Number.isNaN(parsedPrice) ||
    parsedPrice <= 0
  ) {
    errors.price = 'ราคาสินค้าต้องเป็นตัวเลขที่มากกว่า 0';
  }

  const parsedStock = Number(stock);
  if (
    stock === '' ||
    stock === null ||
    stock === undefined ||
    Number.isNaN(parsedStock) ||
    !Number.isInteger(parsedStock) ||
    parsedStock < 0
  ) {
    errors.stock = 'จำนวนสต็อกต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
