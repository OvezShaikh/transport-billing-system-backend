import { requestContext } from '../services/context.js';
import express from 'express';
import multer from 'multer';
import ExcelJS from 'exceljs';
import Vehicle from '../models/Vehicle.js';

const router = express.Router();
const storage = multer.memoryStorage();
const upload = multer({ 
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.includes('excel') || file.mimetype.includes('spreadsheet') || 
        file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
        file.mimetype === 'application/vnd.ms-excel') {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files are allowed'), false);
    }
  }
});

const excelDateToJSDate = (excelDate) => {
  if (typeof excelDate === 'number') {
    return new Date(Math.round((excelDate - 25569) * 86400 * 1000));
  }
  return excelDate;
};

const parseCellValue = (cell) => {
  if (!cell || cell.value === null || cell.value === undefined) {
    return null;
  }

  let value = cell.value;

  // Handle formula cells
  if (value && typeof value === 'object' && value.result !== undefined) {
    value = value.result;
  }

  // Handle rich text
  if (value && typeof value === 'object' && value.richText) {
    value = value.richText.map(rt => rt.text).join('');
  }

  // Convert to string if it's an object without special handling
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    value = value.toString();
  }

  // Trim strings and convert empty strings to null
  if (typeof value === 'string') {
    value = value.trim();
    if (value === '') {
      return null;
    }
  }

  return value;
};

router.post('/bulk-upload', upload.single('file'), requestContext, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    console.log('Processing file:', req.file.originalname, 'Size:', req.file.size);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(req.file.buffer);
    const worksheet = workbook.worksheets[0];

    if (!worksheet) {
      return res.status(400).json({ message: 'No worksheet found in the file' });
    }

    // Map Excel header to DB field names
    const headerMap = {
      'VEH NO': 'vehicleNo',
      'VEHICLE NO': 'vehicleNo',
      'VEHICLE NUMBER': 'vehicleNo',
      'PLANT': 'plant',
      'CHASSIS NO.': 'chassisNo',
      'CHASSIS NO': 'chassisNo',
      'CHASSIS NUMBER': 'chassisNo',
      'Vehicle Model': 'vehicleModel',
      'VEHICLE MODEL': 'vehicleModel',
      'Vehicle Type': 'vehicleType',
      'VEHICLE TYPE': 'vehicleType',
      'Date of Registration': 'dateOfRegistration',
      'DATE OF REGISTRATION': 'dateOfRegistration',
      'REGISTRATION DATE': 'dateOfRegistration',
      'FUEL TYPE': 'fuelType',
      'AGE': 'age',
      'FITNESS EXP': 'fitnessExp',
      'FITNESS EXPIRY': 'fitnessExp',
      'FITNESS EXPIRY DATE': 'fitnessExp',
      'INSURANCE EXP': 'insuranceExp',
      'INSURANCE EXPIRY': 'insuranceExp',
      'INSURANCE EXPIRY DATE': 'insuranceExp',
      'INSURER': 'insurer',
      'ROAD TAX EXP': 'roadTaxExp',
      'ROAD TAX EXPIRY': 'roadTaxExp',
      'ROAD TAX EXPIRY DATE': 'roadTaxExp',
      'PUC EXP': 'pucExp',
      'PUC EXPIRY': 'pucExp',
      'PUC EXPIRY DATE': 'pucExp',
      'SP EXP': 'spExp',
      'SP EXPIRY': 'spExp',
      'NP EXP': 'npExp',
      'NP EXPIRY': 'npExp',
      'REMARK': 'remark',
      'NOTES': 'remark'
    };

    // Read header row and map columns
    const headerRow = worksheet.getRow(1);
    const columnIndexes = {};
    
    headerRow.eachCell((cell, colNumber) => {
      const key = parseCellValue(cell)?.toString().trim().toUpperCase();
      if (key && headerMap[key]) {
        columnIndexes[headerMap[key]] = colNumber;
      }
    });

    console.log('Detected columns:', columnIndexes);
    console.log('Total rows in worksheet:', worksheet.rowCount);

    // Validate that we found required columns
    if (!columnIndexes.vehicleNo) {
      return res.status(400).json({ 
        message: 'Required column "VEH NO" not found. Please check your file headers.' 
      });
    }

    const validRows = [];
    let rowCount = 0;
    let errorCount = 0;
    let skippedCount = 0;

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // Skip header row

      try {
        const rowData = {};
        let hasRequiredData = false;

        for (const field in columnIndexes) {
          const colNumber = columnIndexes[field];
          
          // Check if cell exists in the row
          if (colNumber <= row.cellCount) {
            const cell = row.getCell(colNumber);
            
            try {
              let value = parseCellValue(cell);

              // Handle date fields
              if (['dateOfRegistration', 'fitnessExp', 'insuranceExp', 'roadTaxExp', 'pucExp', 'spExp', 'npExp'].includes(field)) {
                if (value) {
                  if (typeof value === 'number') {
                    value = excelDateToJSDate(value);
                  } else if (typeof value === 'string') {
                    // Try to parse string dates
                    const parsedDate = new Date(value);
                    value = isNaN(parsedDate.getTime()) ? null : parsedDate;
                  }
                }
              }

              // Handle numeric fields
              if (['age'].includes(field) && value) {
                if (typeof value === 'string') {
                  value = parseInt(value) || null;
                }
              }

              rowData[field] = value;
              
              // Check if this row has required vehicleNo data
              if (field === 'vehicleNo' && value !== null && value !== '') {
                hasRequiredData = true;
              }

            } catch (cellError) {
              console.warn(`Error parsing cell at row ${rowNumber}, col ${colNumber}:`, cellError);
              rowData[field] = null;
            }
          } else {
            rowData[field] = null;
          }
        }

        // Only add row if it has required vehicleNo data
        if (hasRequiredData) {
          validRows.push(rowData);
          rowCount++;
        } else {
          console.log(`Skipping row ${rowNumber}: No vehicle number found`);
          skippedCount++;
        }

      } catch (rowError) {
        console.error(`Error processing row ${rowNumber}:`, rowError);
        errorCount++;
      }
    });

    console.log(`Processed ${rowCount} valid rows, ${skippedCount} skipped rows, ${errorCount} errors`);
    console.log('Sample of first few valid rows:', validRows.slice(0, 3));

    if (validRows.length === 0) {
      return res.status(400).json({ 
        message: 'No valid data found in the file. Please ensure all rows have a vehicle number.' 
      });
    }

    // Validate rows before insertion
    const validatedRows = validRows.map((row, index) => {
      // Ensure vehicleNo is not null or empty
      if (!row.vehicleNo || row.vehicleNo.toString().trim() === '') {
        throw new Error(`Row ${index + 2} has empty vehicle number`);
      }
      
      // Trim string fields
      Object.keys(row).forEach(key => {
        if (typeof row[key] === 'string') {
          row[key] = row[key].trim();
        }
      });
      
      return row;
    });

    console.log(`Attempting to create ${validatedRows.length} vehicles...`);

    // Use individual creation with batches to handle large datasets
    const BATCH_SIZE = 50; // Process 50 records at a time
    let createdCount = 0;
    let errorCountFinal = 0;
    const errors = [];

    // Process in batches to avoid memory issues
    for (let i = 0; i < validatedRows.length; i += BATCH_SIZE) {
      const batch = validatedRows.slice(i, i + BATCH_SIZE);
      console.log(`Processing batch ${Math.floor(i/BATCH_SIZE) + 1} with ${batch.length} vehicles...`);

      const batchPromises = batch.map(async (row, batchIndex) => {
        try {
          await Vehicle.create(row, { validate: true });
          createdCount++;
          if (createdCount % 10 === 0) {
            console.log(`Progress: ${createdCount}/${validatedRows.length} vehicles created`);
          }
          return { success: true, vehicleNo: row.vehicleNo };
        } catch (dbError) {
          console.error(`Error creating vehicle ${row.vehicleNo}:`, dbError.message);
          errorCountFinal++;
          errors.push({
            vehicleNo: row.vehicleNo,
            error: dbError.message
          });
          return { success: false, vehicleNo: row.vehicleNo, error: dbError.message };
        }
      });

      // Wait for current batch to complete before processing next
      await Promise.all(batchPromises);
    }

    console.log(`Final results: ${createdCount} vehicles created, ${errorCountFinal} errors`);

    let message = `Bulk upload completed: ${createdCount} vehicles created successfully`;
    if (errorCountFinal > 0) {
      message += `, ${errorCountFinal} errors`;
    }

    res.json({ 
      message,
      created: createdCount,
      errors: errorCountFinal,
      totalProcessed: rowCount,
      totalSkipped: skippedCount,
      totalRowsInFile: worksheet.rowCount - 1, // Exclude header
      detailedErrors: errors.length > 0 ? errors.slice(0, 10) : undefined // Limit error details
    });

  } catch (err) {
    console.error('Bulk upload error:', err);
    res.status(500).json({ 
      message: 'Failed to process upload', 
      error: err.message 
    });
  }
});

export default router;