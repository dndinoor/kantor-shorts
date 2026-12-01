// Error aplikasi + penerjemah error MySQL -> respons API yang ramah.
export class AppError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
export const notFound = (what) => new AppError(404, 'NOT_FOUND', `${what} tidak ditemukan`);
export const badRequest = (msg) => new AppError(400, 'BAD_REQUEST', msg);
export const validationError = (details, msg = 'Data tidak valid') => new AppError(422, 'VALIDATION_ERROR', msg, details);
export const conflict = (msg, details) => new AppError(409, 'CONFLICT', msg, details);

// Nama constraint -> pesan ketika baris yang akan dihapus masih direferensikan.
const REFERENCED_MESSAGES = {
  fk_bom_child: 'Komponen ini masih dipakai sebagai bahan di BOM lain. Hapus baris BOM terkait terlebih dahulu.',
  fk_machines_type: 'Tipe mesin ini masih dipakai oleh mesin. Hapus/ganti mesin terkait terlebih dahulu.',
};

/** Terjemahkan error driver MySQL; kembalikan AppError, atau error asli bila tidak dikenal. */
export function translateDbError(err) {
  if (err instanceof AppError) return err;
  switch (err?.code) {
    case 'ER_DUP_ENTRY': {
      const key = /for key '([^']+)'/.exec(err.sqlMessage || '')?.[1] || '';
      if (key.includes('revisions')) return conflict('Kode revisi sudah ada untuk komponen ini', { revision_code: 'Sudah dipakai' });
      if (key.includes('game_saves')) return conflict('Nama save game sudah dipakai', { name: 'Sudah dipakai' });
      return conflict('Kode sudah dipakai pada save game ini', { code: 'Kode sudah dipakai' });
    }
    case 'ER_ROW_IS_REFERENCED_2': {
      const c = /CONSTRAINT `([^`]+)`/.exec(err.sqlMessage || '')?.[1];
      return conflict(REFERENCED_MESSAGES[c] || 'Data masih dipakai oleh data lain sehingga tidak dapat dihapus.');
    }
    case 'ER_NO_REFERENCED_ROW_2':
      return validationError({}, 'Referensi data tidak valid (data induk tidak ada pada save game ini)');
    case 'ER_CHECK_CONSTRAINT_VIOLATED':
      return validationError({}, 'Data melanggar aturan integritas database');
    case 'ER_DATA_TOO_LONG':
    case 'ER_WARN_DATA_OUT_OF_RANGE':
    case 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD':
    case 'WARN_DATA_TRUNCATED':
      return validationError({}, 'Nilai di luar batas yang diizinkan database');
    default:
      return err;
  }
}
