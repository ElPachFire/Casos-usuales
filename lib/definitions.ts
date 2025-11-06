export type User = {
  id: string;
  documento: string;
  contraseña: string;
};

export type FolioCierreRequest = {
    HISCKEY: string;
    HISTipDoc: string;
    HISCSEC: number;
};

export type FolioCierreResponse = {
    success: boolean;
    message: string;
};

