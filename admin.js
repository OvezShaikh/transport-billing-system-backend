import crypto from 'node:crypto';
import AdminJS from 'adminjs';
import AdminJSExpress from '@adminjs/express';
import AdminJSSequelize from '@adminjs/sequelize';
import bcrypt from 'bcryptjs';
import { sequelize } from './models/index.js';
import Entry from './models/Entry.js';
import User from './models/User.js';
import Vehicle from './models/Vehicle.js';

AdminJS.registerAdapter(AdminJSSequelize);

const adminJs = new AdminJS({
  databases: [sequelize],
  rootPath: '/admin',
  
  // Branding and Styling using only AdminJS built-in options
  branding: {
    companyName: 'Transport Billing System',
    logo: false,
    withMadeWithLove: false,
    theme: {
      colors: {
        primary100: '#1e40af',
        primary80: '#1d4ed8',
        primary60: '#2563eb',
        primary40: '#3b82f6',
        primary20: '#60a5fa',
        accent: '#10b981',
        love: '#dc2626',
        grey100: '#1f2937',
        grey80: '#374151',
        grey60: '#4b5563',
        grey40: '#6b7280',
        grey20: '#9ca3af',
        white: '#ffffff',
        bg: '#f8fafc',
        border: '#e5e7eb',
      },
    },
  },

  // Default settings
  defaultTheme: 'light',

  resources: [
    {
      resource: Entry,
      options: {
        navigation: {
          name: 'Billing',
          icon: 'CreditCard',
        },
        // Let AdminJS automatically detect properties from the model
        actions: {
          new: { 
            isAccessible: true,
          },
          edit: { 
            isAccessible: true,
          },
          delete: { 
            isAccessible: true,
          },
          list: { 
            isAccessible: true,
          },
          show: { 
            isAccessible: true,
          },
          bulkDelete: {
            isAccessible: false,
          },
        },
        // Remove custom property configurations to use auto-detected ones
      },
    },
    {
      resource: Vehicle,
      options: {
        navigation: {
          name: 'Vehicle Fleet',
          icon: 'Truck',
        },
        properties: {
          vehicleNo: {
            isTitle: true,
          },
          dateOfRegistration: {
            type: 'date',
          },
          fitnessExp: {
            type: 'date',
          },
          insuranceExp: {
            type: 'date',
          },
          roadTaxExp: {
            type: 'date',
          },
          pucExp: {
            type: 'date',
          },
          spExp: {
            type: 'date',
          },
          npExp: {
            type: 'date',
          },
          age: {
            type: 'number',
          },
          createdAt: {
            isVisible: { list: false, show: true, edit: false, filter: true },
          },
          updatedAt: {
            isVisible: { list: false, show: true, edit: false, filter: true },
          },
        },
        actions: {
          new: { 
            isAccessible: true,
          },
          edit: { 
            isAccessible: true,
          },
          delete: { 
            isAccessible: true,
          },
          list: { 
            isAccessible: true,
          },
          show: { 
            isAccessible: true,
          },
          bulkDelete: {
            isAccessible: false,
          },
        },
        listProperties: [
          'id', 'vehicleNo', 'plant', 'vehicleModel', 'vehicleType',
          'dateOfRegistration', 'fuelType', 'age', 'fitnessExp', 'insuranceExp'
        ],
        editProperties: [
          'vehicleNo', 'plant', 'chassisNo', 'vehicleModel', 'vehicleType',
          'dateOfRegistration', 'fuelType', 'age', 'fitnessExp', 'insuranceExp',
          'insurer', 'roadTaxExp', 'pucExp', 'spExp', 'npExp', 'remark'
        ],
        filterProperties: [
          'vehicleNo', 'vehicleType', 'plant', 'fuelType'
        ],
        showProperties: [
          'id', 'vehicleNo', 'plant', 'chassisNo', 'vehicleModel', 'vehicleType',
          'dateOfRegistration', 'fuelType', 'age', 'fitnessExp', 'insuranceExp',
          'insurer', 'roadTaxExp', 'pucExp', 'spExp', 'npExp', 'remark',
          'createdAt', 'updatedAt'
        ],
      }
    },
    {
  resource: User,
  options: {
    navigation: {
      name: 'User Management',
      icon: 'User',
    },
    properties: {
      username: {
        isTitle: true,
      },
      password: {
        isVisible: { 
          list: false, 
          show: false, 
          edit: true, 
          filter: false 
        },
        type: 'password',
      },
      role: {
        availableValues: [
          { value: 'admin', label: 'Administrator' },
          { value: 'transport', label: 'Transport Manager' },
          { value: 'billing', label: 'Billing Staff' },
        ],
      },
      createdAt: {
        isVisible: { list: false, show: true, edit: false, filter: true },
      },
      updatedAt: {
        isVisible: { list: false, show: true, edit: false, filter: true },
      },
    },
    actions: {
      delete: { 
        isAccessible: false,
      },
      edit: {
        isAccessible: ({ currentAdmin }) =>
          currentAdmin && currentAdmin.email === 'admin@example.com',
        before: async (request) => {
          if (request.payload.password) {
            request.payload = {
              ...request.payload,
              password: await bcrypt.hash(request.payload.password, 10),
            };
          }
          return request;
        },
      },
      new: {
        isAccessible: ({ currentAdmin }) =>
          currentAdmin && currentAdmin.email === 'admin@example.com',
        before: async (request) => {
          if (request.payload.password) {
            request.payload = {
              ...request.payload,
              password: await bcrypt.hash(request.payload.password, 10),
            };
          }
          return request;
        },
      },
      list: {
        isAccessible: ({ currentAdmin }) =>
          currentAdmin && currentAdmin.email === 'admin@example.com',
      },
      show: {
        isAccessible: ({ currentAdmin }) =>
          currentAdmin && currentAdmin.email === 'admin@example.com',
      },
      bulkDelete: {
        isAccessible: false,
      },
    },
    listProperties: [
      'id', 'username', 'role', 'createdAt'
    ],
    editProperties: [
      'username', 'password', 'role'
    ],
    filterProperties: [
      'username', 'role'
    ],
    showProperties: [
      'id', 'username', 'role', 'createdAt', 'updatedAt'
    ],
  },
},
  ],

  // Environment settings
  env: {
    ADMIN_EMAIL: process.env.ADMIN_EMAIL || 'admin@example.com',
  },

  // Settings for better UI
  settings: {
    defaultPerPage: 50,
  },
});

// Authentication for AdminJS
const adminRouter = AdminJSExpress.buildAuthenticatedRouter(adminJs, {
  authenticate: async (email, password) => {
    if (process.env.ADMIN_PASSWORD && email === (process.env.ADMIN_EMAIL || 'admin@example.com') && password === process.env.ADMIN_PASSWORD) {
      return { 
        email,
        title: 'System Administrator'
      };
    }
    return null;
  },
  cookiePassword: process.env.ADMIN_COOKIE_SECRET || crypto.randomBytes(32).toString('hex'),
});

export { adminJs, adminRouter };