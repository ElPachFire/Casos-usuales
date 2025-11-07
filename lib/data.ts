import sql from "mssql";
import mysql from "mysql2/promise";
import { User } from "./definitions";

/* ----------------- CONFIGURACIONES ----------------- */

const sqlConfig = {
  user: process.env.SQL_USERNAME || "",
  password: process.env.SQL_PASSWORD || "",
  server: process.env.SQL_HOST || "",
  port: Number(process.env.SQL_PORT || 1433),
  database: process.env.SQL_DATABASE || "",
  options: {
    encrypt: false,
  },
};

const mySqlConfig = {
  user: process.env.MYSQL_USERNAME || "",
  password: process.env.MYSQL_PASSWORD || "",
  host: process.env.MYSQL_HOST || "",
  port: Number(process.env.MYSQL_PORT || 3306),
  database: process.env.MYSQL_DATABASE || "",
};

/* ----------------- POOLS REUTILIZABLES ----------------- */

let connectionPool: sql.ConnectionPool | null = null;
let mysqlPool: mysql.Pool | null = null;

/* ✅ Conexión SQL Server */
export async function getSQLPool() {
  if (!connectionPool) {
    connectionPool = await sql.connect(sqlConfig);
    console.log("✅ Conectado a SQL Server");
  }
  return connectionPool;
}

/* ✅ Conexión MySQL */
export async function getMySQLPool() {
  if (!mysqlPool) {
    mysqlPool = mysql.createPool(mySqlConfig);
    console.log("✅ MySQL pool creado correctamente");
  }
  return mysqlPool;
}

/* ----------------- CONSULTAS ----------------- */

// Buscar usuario en MySQL
export async function usuario(documento: string): Promise<User | undefined> {
  const pool = await getMySQLPool();
  try {
    const [results] = await pool.query("SELECT * FROM Usuarios WHERE documento = ?", [documento]);
    const resultados = results as User[];
    return resultados[0];
  } catch (error) {
    console.error("❌ Error al buscar usuario:", error);
    throw new Error("Failed to fetch users.");
  }
}

/* Buscar ingresos por MPCedu (SQL Server) */
export async function buscarIngresosDB(MPCedu: string) {
  const pool = await getSQLPool();
  try {
    const resultado = await pool.request().input("MPCedu", sql.VarChar, MPCedu)
      .query("SELECT * FROM INGRESOS WHERE MPCedu = @MPCedu");
    return resultado.recordset ?? [];
  } catch (error) {
    console.error("❌ Error al buscar ingresos:", error);
    throw error;
  }
}

/* Buscar folio por datos específicos (SQL Server) */
export async function buscarFolioDB(
  HISCKEY: string,
  HISTipDocOrUndefined: string | null = null,
  HISCCIE: number = 0,
  HISCSEC?: number
) {
  const pool = await getSQLPool();
  try {
    // Construir WHERE dinámico: siempre por HISCKEY y (si llega) HISCSEC; HISTipDoc es opcional
    const inputs = pool.request();
    inputs.input("HISCKEY", sql.VarChar, HISCKEY);
    inputs.input("HISCCIE", sql.Int, HISCCIE);
    let whereClauses = ["HCCOM1.HISCKEY = @HISCKEY", "HCCOM1.HISCCIE = @HISCCIE"];

    if (typeof HISCSEC !== "undefined") {
      inputs.input("HISCSEC", sql.Int, HISCSEC);
      whereClauses.push("HCCOM1.HISCSEC = @HISCSEC");
    }

    if (HISTipDocOrUndefined) {
      inputs.input("HISTipDoc", sql.VarChar, HISTipDocOrUndefined);
      whereClauses.push("HCCOM1.HISTipDoc = @HISTipDoc");
    }

    const sqlQuery = `
      SELECT
        HCCOM1.HISCKEY,
        HCCOM1.HISTipDoc,
        HCCOM1.HISCCIE,
        HCCOM1.HISCSEC,
        HCCOM1.HISCFCON,
        -- otros campos que necesites
        CAPBAS.MPNOMC
      FROM HCCOM1
      LEFT JOIN CAPBAS ON CAPBAS.MPCedu = HCCOM1.HISCKEY AND CAPBAS.MPTDoc = HCCOM1.HISTipDoc
      WHERE ${whereClauses.join(" AND ")}
    `;

    const resultado = await inputs.query(sqlQuery);
    return resultado.recordset ?? [];
  } catch (error) {
    console.error("❌ Error al buscar folio:", error);
    throw error;
  }
}

/* Cerrar folio (SQL Server) */
export async function cerrarFolioDB(HISCKEY: string, HISTipDoc: string, HISCSEC: number) {
  const pool = await getSQLPool();
  try {
    const resultado = await pool.request()
      .input("HISCKEY", sql.VarChar, HISCKEY)
      .input("HISTipDoc", sql.VarChar, HISTipDoc)
      .input("HISCSEC", sql.Int, HISCSEC)
      .query("UPDATE HCCOM1 SET HISCCIE = 1 WHERE HISCKEY = @HISCKEY AND HISTipDoc = @HISTipDoc AND HISCSEC = @HISCSEC");

    if (resultado.rowsAffected[0] === 0) {
      return { success: false, message: "No se encontró el folio o no se actualizó." };
    }

    console.log(`✅ Folio cerrado correctamente para ${HISCKEY}`);
    return { success: true };
  } catch (error) {
    console.error("❌ Error al cerrar folio:", error);
    throw error;
  }
}

/* Buscar nombre de paciente por folio (SQL Server) */
export async function buscarNombrePacientePorFolio(HISCKEY: string, HISTipDoc: string, HISCSEC: number) {
  const pool = await getSQLPool();
  try {
    const resultado = await pool.request()
      .input("HISCKEY", sql.VarChar, HISCKEY)
      .input("HISTipDoc", sql.VarChar, HISTipDoc)
      .input("HISCSEC", sql.Int, HISCSEC)
      .query(`
        SELECT 
          CAPBAS.MPNOMC AS NOMBRE_COMPLETO,
          CAPBAS.MPCEDU  AS DOCUMENTO,
          HCCOM1.HISTipDoc AS TIPO_DOCUMENTO,
          HCCOM1.HISCFCON AS FECHA
        FROM HCCOM1 
        INNER JOIN CAPBAS 
          ON CAPBAS.MPCedu = HCCOM1.HISCKEY
         AND CAPBAS.MPTDoc = HCCOM1.HISTipDoc
        WHERE HCCOM1.HISCKEY = @HISCKEY
          AND HCCOM1.HISTipDoc = @HISTipDoc
          AND HCCOM1.HISCSEC = @HISCSEC
      `);

    const row = (resultado.recordset ?? [])[0];
    if (!row) return null;

    return {
      nombre: row.NOMBRE_COMPLETO ?? null,
      documento: row.DOCUMENTO ?? null,
      fecha: row.FECHA ?? null,
      tipodoc: row.TIPO_DOCUMENTO ?? null,
    };
  } catch (error) {
    console.error("Error buscarNombrePacientePorFolio:", error);
    throw error;
  }
}
