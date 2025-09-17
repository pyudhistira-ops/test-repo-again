export class ValidationError extends Error {
  constructor(field, message, value = null) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
    this.value = value;
    this.timestamp = new Date().toISOString();
  }
}

export class FormValidator {
  constructor() {
    this.errors = [];
    this.rules = new Map();
  }

  addRule(field, rule, message) {
    if (!this.rules.has(field)) {
      this.rules.set(field, []);
    }
    this.rules.get(field).push({ rule, message });
    return this;
  }

  required(field, message = `${field} is required`) {
    return this.addRule(field, (value) => {
      return value !== null && value !== undefined && value !== '';
    }, message);
  }

  email(field, message = 'Invalid email format') {
    return this.addRule(field, (value) => {
      if (!value) return true;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailRegex.test(value);
    }, message);
  }

  minLength(field, length, message = null) {
    return this.addRule(field, (value) => {
      if (!value) return true;
      return value.length >= length;
    }, message || `${field} must be at least ${length} characters`);
  }

  maxLength(field, length, message = null) {
    return this.addRule(field, (value) => {
      if (!value) return true;
      return value.length <= length;
    }, message || `${field} must be no more than ${length} characters`);
  }

  pattern(field, regex, message = 'Invalid format') {
    return this.addRule(field, (value) => {
      if (!value) return true;
      return regex.test(value);
    }, message);
  }

  numeric(field, message = 'Must be a number') {
    return this.addRule(field, (value) => {
      if (!value) return true;
      return !isNaN(value) && isFinite(value);
    }, message);
  }

  min(field, minValue, message = null) {
    return this.addRule(field, (value) => {
      if (value === null || value === undefined) return true;
      const num = Number(value);
      return !isNaN(num) && num >= minValue;
    }, message || `${field} must be at least ${minValue}`);
  }

  max(field, maxValue, message = null) {
    return this.addRule(field, (value) => {
      if (value === null || value === undefined) return true;
      const num = Number(value);
      return !isNaN(num) && num <= maxValue;
    }, message || `${field} must be no more than ${maxValue}`);
  }

  url(field, message = 'Invalid URL') {
    return this.addRule(field, (value) => {
      if (!value) return true;
      try {
        new URL(value);
        return true;
      } catch {
        return false;
      }
    }, message);
  }

  date(field, message = 'Invalid date') {
    return this.addRule(field, (value) => {
      if (!value) return true;
      const date = new Date(value);
      return date instanceof Date && !isNaN(date);
    }, message);
  }

  custom(field, validationFn, message = 'Validation failed') {
    return this.addRule(field, validationFn, message);
  }

  validate(data) {
    this.errors = [];
    
    for (const [field, rules] of this.rules.entries()) {
      const value = data[field];
      
      for (const { rule, message } of rules) {
        if (!rule(value)) {
          this.errors.push(new ValidationError(field, message, value));
          break;
        }
      }
    }
    
    return this.errors.length === 0;
  }

  getErrors() {
    return this.errors;
  }

  getErrorsForField(field) {
    return this.errors.filter(error => error.field === field);
  }

  getErrorMessages() {
    return this.errors.map(error => error.message);
  }

  getErrorsAsObject() {
    const errorObj = {};
    for (const error of this.errors) {
      if (!errorObj[error.field]) {
        errorObj[error.field] = [];
      }
      errorObj[error.field].push(error.message);
    }
    return errorObj;
  }

  clear() {
    this.errors = [];
    this.rules.clear();
    return this;
  }
}

export const validators = {
  isEmail: (value) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value);
  },

  isPhone: (value) => {
    const phoneRegex = /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/;
    return phoneRegex.test(value);
  },

  isPostalCode: (value, country = 'US') => {
    const patterns = {
      US: /^\d{5}(-\d{4})?$/,
      UK: /^[A-Z]{1,2}\d{1,2}[A-Z]?\s?\d[A-Z]{2}$/i,
      CA: /^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i,
      AU: /^\d{4}$/,
      DE: /^\d{5}$/,
      FR: /^\d{5}$/,
      JP: /^\d{3}-?\d{4}$/
    };
    
    const pattern = patterns[country] || patterns.US;
    return pattern.test(value);
  },

  isCreditCard: (value) => {
    const cleaned = value.replace(/\s/g, '');
    const cardRegex = /^(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13}|6(?:011|5[0-9]{2})[0-9]{12})$/;
    return cardRegex.test(cleaned) && luhnCheck(cleaned);
  },

  isStrongPassword: (value) => {
    const minLength = 8;
    const hasUpperCase = /[A-Z]/.test(value);
    const hasLowerCase = /[a-z]/.test(value);
    const hasNumbers = /\d/.test(value);
    const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(value);
    
    return value.length >= minLength && 
           hasUpperCase && 
           hasLowerCase && 
           hasNumbers && 
           hasSpecialChar;
  },

  isAlpha: (value) => {
    return /^[a-zA-Z]+$/.test(value);
  },

  isAlphanumeric: (value) => {
    return /^[a-zA-Z0-9]+$/.test(value);
  },

  isHexColor: (value) => {
    return /^#?([a-f\d]{3}|[a-f\d]{6})$/i.test(value);
  },

  isIPAddress: (value) => {
    const ipv4 = /^(\d{1,3}\.){3}\d{1,3}$/;
    const ipv6 = /^([a-f0-9]{1,4}:){7}[a-f0-9]{1,4}$/i;
    return ipv4.test(value) || ipv6.test(value);
  },

  isJSON: (value) => {
    try {
      JSON.parse(value);
      return true;
    } catch {
      return false;
    }
  },

  isBase64: (value) => {
    const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
    return base64Regex.test(value) && value.length % 4 === 0;
  },

  isEmpty: (value) => {
    if (value === null || value === undefined) return true;
    if (typeof value === 'string') return value.trim().length === 0;
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'object') return Object.keys(value).length === 0;
    return false;
  }
};

function luhnCheck(cardNumber) {
  let sum = 0;
  let isEven = false;
  
  for (let i = cardNumber.length - 1; i >= 0; i--) {
    let digit = parseInt(cardNumber[i], 10);
    
    if (isEven) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    
    sum += digit;
    isEven = !isEven;
  }
  
  return sum % 10 === 0;
}

export function sanitizeInput(input, type = 'text') {
  if (typeof input !== 'string') {
    return input;
  }
  
  let sanitized = input.trim();
  
  switch (type) {
    case 'html':
      sanitized = sanitized
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
      break;
      
    case 'sql':
      sanitized = sanitized
        .replace(/'/g, "''")
        .replace(/;/g, '')
        .replace(/--/g, '')
        .replace(/\/\*/g, '')
        .replace(/\*\//g, '');
      break;
      
    case 'email':
      sanitized = sanitized.toLowerCase().replace(/[^a-z0-9@._-]/g, '');
      break;
      
    case 'alphanumeric':
      sanitized = sanitized.replace(/[^a-zA-Z0-9]/g, '');
      break;
      
    case 'numeric':
      sanitized = sanitized.replace(/[^0-9.-]/g, '');
      break;
      
    case 'phone':
      sanitized = sanitized.replace(/[^0-9+()-\s]/g, '');
      break;
      
    default:
      sanitized = sanitized.replace(/[<>]/g, '');
  }
  
  return sanitized;
}

export function createFormValidation(config) {
  const validator = new FormValidator();
  
  for (const field in config) {
    const rules = config[field];
    
    if (rules.required) {
      validator.required(field, rules.required === true ? undefined : rules.required);
    }
    
    if (rules.email) {
      validator.email(field, rules.email === true ? undefined : rules.email);
    }
    
    if (rules.minLength) {
      validator.minLength(field, rules.minLength.value, rules.minLength.message);
    }
    
    if (rules.maxLength) {
      validator.maxLength(field, rules.maxLength.value, rules.maxLength.message);
    }
    
    if (rules.pattern) {
      validator.pattern(field, rules.pattern.regex, rules.pattern.message);
    }
    
    if (rules.custom) {
      validator.custom(field, rules.custom.fn, rules.custom.message);
    }
  }
  
  return validator;
}