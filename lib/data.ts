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

/* Comprueba si una cama (MPNUMC) está disponible en MAEPAB1. */
// Retorna true si MPDISP === '0' (o no asignada), false si está ocupada ('1').
export async function isCamaDisponible(MPNUMC: string) {
  const pool = await getSQLPool();
  try {
    const req = pool.request();
    req.input("MPNUMC", sql.VarChar, String(MPNUMC).trim());
    const result = await req.query(`
      SELECT TOP 1 MPDISP
      FROM MAEPAB1
      WHERE MPNUMC = @MPNUMC
    `);
    const row = (result.recordset ?? [])[0];
    // si no existe registro, considerar NO disponible por seguridad (o cambiar según regla)
    if (!row) return false;
    const disp = (row.MPDISP ?? "").toString().trim();
    // Ajustar según convenio de tu BD: '1' = ocupado, '0' = disponible
    return disp === "0";
  } catch (err) {
    console.error("isCamaDisponible error:", err);
    throw err;
  }
}

// Modificación: antes de realizar la transacción en asignarCamaPaciente, validar disponibilidad
export async function asignarCamaPaciente(params: {
  documento: string;
  tipoDoc: string;
  ingreso: number;
  cama: string;
  pabellon: string;
  dx?: string | null;
  usuario?: string;
}) {
  const { documento, tipoDoc, ingreso, cama, pabellon, dx = null, usuario = "SISTEMAS" } = params;

  // Verificación previa
  const disponible = await isCamaDisponible(cama);
  if (!disponible) {
    // lanzar error para que el caller maneje y devuelva mensaje apropiado
    throw new Error(`Cama ${cama} no disponible`);
  }

  const pool = await getSQLPool();
  const tx = pool.transaction();
  await tx.begin();
  try {
    const req = tx.request();
    req.input("TFCEDU", sql.VarChar, documento);
    req.input("TFTDOC", sql.VarChar, tipoDoc);
    req.input("TMCTVING", sql.Int, ingreso);
    req.input("MPNUMC", sql.VarChar, cama);
    req.input("MPCODP", sql.VarChar, pabellon);
    req.input("MPUDX", sql.VarChar, dx);
    req.input("USUARIO", sql.VarChar, usuario);

    // 1) Actualizar TMPFAC: asignar cama y pabellón, actualizar CLAPRO desde MAEPAB
    await req.query(`
      UPDATE TMPFAC
      SET TFCCODCAM = @MPNUMC,
          TFCCODPAB = @MPCODP,
          CLAPRO = (SELECT mpclapro FROM MAEPAB WHERE mpcodp = @MPCODP)
      WHERE TFCEDU = @TFCEDU
        AND TFTDOC = @TFTDOC
        AND TMCTVING = @TMCTVING;
    `);

    // 2) Actualizar MAEPAB1: marcar disponible y asignar paciente
    await req.query(`
      UPDATE MAEPAB1
      SET MPDISP = '1',
          MPFCHI = CONVERT(VARCHAR(8), GETDATE(), 112),
          MPUCED = @TFCEDU,
          MPUDOC = @TFTDOC,
          MPCTVIN = @TMCTVING,
          MPUDX = @MPUDX
      WHERE MPNUMC = @MPNUMC;
    `);

    // --- REEMPLAZA LOS INSERTS AGREGADOS POR UNA VERSIÓN QUE CALCULA VALORES ÚNICOS ---
    // obtener maximos actuales para evitar clave duplicada
    const maxRes = await req.query(`
      SELECT 
        ISNULL(MAX(HISCAMCTV), 0) AS maxCTV,
        ISNULL(MAX(HISCNSING), 0) AS maxNSING
      FROM MAEPAB11
      WHERE MPNUMC = @MPNUMC
    `);
    const maxRow = (maxRes.recordset ?? [])[0] ?? { maxCTV: 0, maxNSING: 0 };
    const nextCTV = Number(maxRow.maxCTV) + 1;
    const nextNSING = Number(maxRow.maxNSING) + 1;

    // obtener datos del último registro para usar MPCEDU / MPTDOC si es necesario
    const lastRes = await req.query(`
      SELECT TOP 1 HISCAMCTV, MPCODP, MPCEDU, MPTDOC
      FROM MAEPAB11
      WHERE MPNUMC = @MPNUMC
      ORDER BY HISCAMCTV DESC
    `);
    const lastRow = (lastRes.recordset ?? [])[0] ?? null;

    // Si existe un registro previo, marcarlo como 'O' (salida) antes de insertar el nuevo 'L'
    if (lastRow && lastRow.HISCAMCTV) {
      req.input("LAST_CTV", sql.Int, Number(lastRow.HISCAMCTV));
      await req.query(`
        UPDATE MAEPAB11
        SET HISCAMEDO = 'O'
        WHERE MPNUMC = @MPNUMC AND HISCAMCTV = @LAST_CTV;
      `);
    }

    // insertar el nuevo movimiento 'L'
    req.input("NEXT_CTV", sql.Int, nextCTV);
    req.input("NEXT_NS", sql.Int, nextNSING);
    // decidir MPCEDU/MPTDOC a insertar (si no hay lastRow, usar los valores actuales)
    const insertMPCEDU = lastRow?.MPCEDU ?? documento;
    const insertMPTDOC = lastRow?.MPTDOC ?? tipoDoc;
    req.input("INSERT_MPCEDU", sql.VarChar, insertMPCEDU);
    req.input("INSERT_MPTDOC", sql.VarChar, insertMPTDOC);

    await req.query(`
      INSERT INTO MAEPAB11 (
        MPCODP, MPNUMC, HISCAMCTV, HISCAMEDO, HISCAMFEC, HISCAMHOR,
        MPCEDU, MPTDOC, HISCAMUSU, HISCNSING
      ) VALUES (
        @MPCODP, @MPNUMC, @NEXT_CTV, 'L', GETDATE(),
        REPLACE(CONVERT(VARCHAR(8), GETDATE(), 108), '.', ':'), 
        @INSERT_MPCEDU, @INSERT_MPTDOC, @USUARIO, @NEXT_NS
      );
    `);

    await tx.commit();
    return { success: true };
  } catch (err) {
    await tx.rollback();
    console.error("asignarCamaPaciente error:", err);
    throw err;
  }
}

/* Sacar paciente de cama (SQL Server) */
export async function sacarPacienteDeCama(params: {
  documento?: string | null;
  tipoDoc?: string | null; // <-- nuevo
  cama?: string | null;
  usuario?: string;
}) {
  const { documento = null, tipoDoc = null, cama = null, usuario = "SISTEMAS" } = params;
  const pool = await getSQLPool();
  const tx = pool.transaction();
  await tx.begin();
  try {
    const req = tx.request();
    const docNorm = documento ? String(documento).replace(/[.\s,]/g, "").trim() : null;
    const camaNorm = cama ? String(cama).trim() : null;
    const tipoNorm = tipoDoc ? String(tipoDoc).trim().toUpperCase() : null;

    // 1) Si no nos dan cama, intentar buscarla en MAEPAB1 por documento (y tipo si se proporcionó)
    let mpnumc = camaNorm;
    if (!mpnumc) {
      req.input("DOC", sql.VarChar, docNorm);
      if (tipoNorm) req.input("TIPO", sql.VarChar, tipoNorm);

      // si tipoDoc fue pasado, exigir coincidencia MPUDOC = tipoNorm
      const findQuery = tipoNorm
        ? `SELECT TOP 1 MPNUMC, MPUDOC, MPUCED FROM MAEPAB1 WHERE MPUCED = @DOC AND MPUDOC = @TIPO`
        : `SELECT TOP 1 MPNUMC, MPUDOC, MPUCED FROM MAEPAB1 WHERE MPUCED = @DOC`;

      const findRes = await req.query(findQuery);
      const found = (findRes.recordset ?? [])[0];
      mpnumc = found?.MPNUMC ?? null;

      if (!mpnumc) {
        // búsqueda más tolerante / normalizada en MAEPAB1
        const findQuery = tipoNorm
          ? `
            SELECT TOP 1 MPNUMC, MPUDOC, MPUCED, MPCEDU
            FROM MAEPAB1
            WHERE (REPLACE(REPLACE(REPLACE(ISNULL(MPUCED,''),'.',''),' ',''),',','') = @DOC
                   OR REPLACE(REPLACE(REPLACE(ISNULL(MPCEDU,''),'.',''),' ',''),',','') = @DOC)
              AND MPUDOC = @TIPO
            ORDER BY MPFCHI DESC;
          `
          : `
            SELECT TOP 1 MPNUMC, MPUDOC, MPUCED, MPCEDU
            FROM MAEPAB1
            WHERE REPLACE(REPLACE(REPLACE(ISNULL(MPUCED,''),'.',''),' ',''),',','') = @DOC
               OR REPLACE(REPLACE(REPLACE(ISNULL(MPCEDU,''),'.',''),' ',''),',','') = @DOC
            ORDER BY MPFCHI DESC;
          `;

        const findRes = await req.query(findQuery);
        const found = (findRes.recordset ?? [])[0];
        mpnumc = found?.MPNUMC ?? null;

        if (!mpnumc) {
          // intentar LIKE si no hubo match exacto
          const likeQuery = `
            SELECT TOP 1 MPNUMC, MPUDOC, MPUCED, MPCEDU
            FROM MAEPAB1
            WHERE REPLACE(REPLACE(REPLACE(ISNULL(MPUCED,''),'.',''),' ',''),',','') LIKE '%' + @DOC + '%'
               OR REPLACE(REPLACE(REPLACE(ISNULL(MPCEDU,''),'.',''),' ',''),',','') LIKE '%' + @DOC + '%'
            ORDER BY MPFCHI DESC;
          `;
          const likeRes = await req.query(likeQuery);
          const likeFound = (likeRes.recordset ?? [])[0];
          mpnumc = likeFound?.MPNUMC ?? null;
        }

        if (!mpnumc) {
          if (tipoNorm) {
            throw new Error(`Tipo de documento no coincide o no se encontró la cama para el documento.`);
          }
          throw new Error("No se encontró cama asociada al documento proporcionado.");
        }
      }
    }

    // entradas para queries
    req.input("MPNUMC", sql.VarChar, mpnumc);
    req.input("TFCEDU", sql.VarChar, docNorm ?? "");
    req.input("USUARIO", sql.VarChar, usuario);
    if (tipoNorm) req.input("TIPODOC", sql.VarChar, tipoNorm);

    // 2) Verificación adicional: si se dio documento y tipo, comprobar que MAEPAB1 coincide
    if (docNorm && tipoNorm) {
      const verify = await req.query(`
        SELECT TOP 1 MPUCED, MPUDOC
        FROM MAEPAB1
        WHERE MPNUMC = @MPNUMC
      `);
      const row = (verify.recordset ?? [])[0] ?? null;
      if (row) {
        const mpudoc = (row.MPUDOC ?? "").toString().trim().toUpperCase();
        const mpcedu = (row.MPUCED ?? "").toString().replace(/[.\s,]/g, "").trim();
        if (mpcedu && mpcedu !== docNorm) {
          throw new Error("Número de documento no coincide con el registro de la cama.");
        }
        if (tipoNorm && mpudoc && mpudoc !== tipoNorm) {
          throw new Error("Tipo de documento no coincide con el registro de la cama.");
        }
      }
    }

    // 3) Actualizar TMPFAC: quitar referencia de cama (si existe folio para el documento y tipo)
    // si TIPODOC fue enviado, usarlo en WHERE para no afectar otros folios
    const tmpWhere = tipoNorm ? "WHERE TFCEDU = @TFCEDU AND TFTDOC = @TIPODOC" : "WHERE TFCEDU = @TFCEDU";
    await req.query(`
      UPDATE TMPFAC
      SET TFCCODCAM = ''
      ${tmpWhere}
    `);

    // 4) Actualizar MAEPAB1: liberar cama y limpiar campos del paciente
    await req.query(`
      UPDATE MAEPAB1
      SET MPUCED = '',
          MPUDOC = '',
          MPCTVIN = 0,
          MPFCHI = '1753-01-01 00:00:00.000',
          MPDISP = '0',
          MPUDX = ''
      WHERE MPNUMC = @MPNUMC
    `);

    // 5) MAEPAB11 - marcar último registro como 'O' (si no lo está) y crear nuevo movimiento 'O'
    const maxRes = await req.query(`
      SELECT ISNULL(MAX(HISCAMCTV),0) AS maxCTV, ISNULL(MAX(HISCNSING),0) AS maxNS
      FROM MAEPAB11
      WHERE MPNUMC = @MPNUMC
    `);
    const maxRow = (maxRes.recordset ?? [])[0] ?? { maxCTV: 0, maxNS: 0 };
    const nextCTV = Number(maxRow.maxCTV) + 1;
    const nextNS = Number(maxRow.maxNS) + 1;

    const lastRes = await req.query(`
      SELECT TOP 1 HISCAMCTV, HISCAMEDO, MPCODP, MPCEDU, MPTDOC
      FROM MAEPAB11
      WHERE MPNUMC = @MPNUMC
      ORDER BY HISCAMCTV DESC
    `);
    const lastRow = (lastRes.recordset ?? [])[0] ?? null;

    if (lastRow && lastRow.HISCAMCTV && String(lastRow.HISCAMEDO ?? "").trim().toUpperCase() !== "O") {
      req.input("LAST_CTV", sql.Int, Number(lastRow.HISCAMCTV));
      await req.query(`
        UPDATE MAEPAB11
        SET HISCAMEDO = 'O'
        WHERE MPNUMC = @MPNUMC AND HISCAMCTV = @LAST_CTV;
      `);
    }

    req.input("NEXT_CTV", sql.Int, nextCTV);
    req.input("NEXT_NS", sql.Int, nextNS);

    // --- COERCIÓN SEGURA DE VALORES ANTES DE BIND ---
    const insertMPCODP = lastRow && lastRow.MPCODP != null ? String(lastRow.MPCODP) : "";
    const insertMPCEDU = ""; // cama liberada -> sin paciente
    const insertMPTDOC = "";

    // usar tamaños explícitos para evitar problemas de tipo
    req.input("INSERT_MPCODP", sql.VarChar(50), insertMPCODP);
    req.input("INSERT_MPCEDU", sql.VarChar(50), insertMPCEDU);
    req.input("INSERT_MPTDOC", sql.VarChar(10), insertMPTDOC);

    await req.query(`
      INSERT INTO MAEPAB11 (
        MPCODP, MPNUMC, HISCAMCTV, HISCAMEDO, HISCAMFEC, HISCAMHOR,
        MPCEDU, MPTDOC, HISCAMUSU, HISCNSING
      ) VALUES (
        @INSERT_MPCODP, @MPNUMC, @NEXT_CTV, 'O', GETDATE(),
        REPLACE(CONVERT(VARCHAR(8), GETDATE(), 108), '.', ':'), 
        @INSERT_MPCEDU, @INSERT_MPTDOC, @USUARIO, @NEXT_NS
      );
    `);

    await tx.commit();
    return { success: true, cama: mpnumc, message: "Paciente retirado de la cama correctamente." };
  } catch (err) {
    await tx.rollback();
    console.error("sacarPacienteDeCama error:", err);
    throw err;
  }
}

/* Buscar ingresos por filtro (SQL Server) */
export async function buscarIngresosPorFiltro(params: {
  mpceduLike: string;
  ingYear?: number;
  ingMonth?: number;
  ingDay?: number;
}) {
  const pool = await getSQLPool();
  const req = pool.request();
  req.input("MP_CEDU_LIKE", sql.VarChar(100), params.mpceduLike);
  if (params.ingYear) req.input("ING_YEAR", sql.Int, params.ingYear);
  if (params.ingMonth) req.input("ING_MONTH", sql.Int, params.ingMonth);
  if (params.ingDay) req.input("ING_DAY", sql.Int, params.ingDay);

  let q = `SELECT * FROM INGRESOS WHERE MPCedu LIKE @MP_CEDU_LIKE`;
  if (params.ingYear) q += ` AND YEAR(IngFecAdm) = @ING_YEAR`;
  if (params.ingMonth) q += ` AND MONTH(IngFecAdm) = @ING_MONTH`;
  if (params.ingDay) q += ` AND DAY(IngFecAdm) = @ING_DAY`;

  const res = await req.query(q);
  return res.recordset ?? [];
}

/* Buscar HC por filtro (SQL Server) */
export async function buscarHcPorFiltro(params: {
  hisckeyLike: string;
  hcYear?: number;
  hiscsecFrom?: number;
  hiscsecTo?: number;
}) {
  const pool = await getSQLPool();
  const req = pool.request();
  req.input("HISCKEY_LIKE", sql.VarChar(100), params.hisckeyLike);
  if (params.hcYear) req.input("HC_YEAR", sql.Int, params.hcYear);
  if (typeof params.hiscsecFrom !== "undefined") req.input("HIScFrom", sql.Int, params.hiscsecFrom);
  if (typeof params.hiscsecTo !== "undefined") req.input("HIScTo", sql.Int, params.hiscsecTo);

  let q = `SELECT FHCCodCto, * FROM HCCOM1 WHERE hisckey LIKE @HISCKEY_LIKE`;
  if (params.hcYear) q += ` AND YEAR(hiscfk) = @HC_YEAR`;
  if (typeof params.hiscsecFrom !== "undefined" && typeof params.hiscsecTo !== "undefined") {
    q += ` AND (HISCSEC BETWEEN @HIScFrom AND @HIScTo)`;
  }

  const res = await req.query(q);
  return res.recordset ?? [];
}

/**
 * Aplica los UPDATEs en una transacción (reutilizable para varios mpcedu si lo necesitas).
 * Recibe parámetros iguales a los que usabas en route.ts.
 */
export async function applyCambioContratos(params: {
  keyExact: string;
  hcUpdateFrom?: number;
  hcUpdateTo?: number;
  oldFHCCodCto?: string;
  newFHCCodCto?: string;
  hcYear?: number;
  ingUpdateMPCedu?: string;
  ingUpdateFilterNit?: string;
  ingUpdateNewNit?: string;
  ingUpdateIngCsc?: string;
}) {
  const pool = await getSQLPool();
  const tx = pool.transaction();
  await tx.begin();
  const req = tx.request();
  const diagnostics: any[] = [];

  try {
    // HCCOM1 update
    if (params.newFHCCodCto && params.oldFHCCodCto && params.hcUpdateFrom && params.hcUpdateTo && params.hcYear) {
      req.input("KEY_EXACT", sql.VarChar, params.keyExact);
      req.input("SEC_FROM", sql.Int, params.hcUpdateFrom);
      req.input("SEC_TO", sql.Int, params.hcUpdateTo);
      req.input("OLD_CTO", sql.VarChar, norm(params.oldFHCCodCto));
      req.input("NEW_CTO", sql.VarChar, norm(params.newFHCCodCto));
      req.input("HC_YEAR", sql.Int, params.hcYear);

      const updateHcQ = `
        UPDATE HCCOM1
        SET FHCCodCto = @NEW_CTO
        WHERE hisckey = @KEY_EXACT
          AND (HISCSEC BETWEEN @SEC_FROM AND @SEC_TO)
          AND FHCCodCto = @OLD_CTO
          AND YEAR(HISFSAL) = @HC_YEAR
      `;
      const updHc = await req.query(updateHcQ);
      diagnostics.push({ table: "HCCOM1", rowsAffected: updHc.rowsAffected });
    }

    // INGRESOS update
    if (params.ingUpdateMPCedu && params.ingUpdateFilterNit && params.ingUpdateNewNit && params.ingUpdateIngCsc) {
      req.input("MPCEDU_EXACT", sql.VarChar, norm(params.ingUpdateMPCedu));
      req.input("OLD_INGNIT", sql.VarChar, norm(params.ingUpdateFilterNit));
      req.input("NEW_INGNIT", sql.VarChar, norm(params.ingUpdateNewNit));
      req.input("INGCSC", sql.VarChar, norm(params.ingUpdateIngCsc));

      const updateIngQ = `
        UPDATE INGRESOS
        SET IngNit = @NEW_INGNIT
        WHERE MPCedu = @MPCEDU_EXACT
          AND IngNit = @OLD_INGNIT
          AND IngCsc = @INGCSC
      `;
      const updIng = await req.query(updateIngQ);
      diagnostics.push({ table: "INGRESOS", rowsAffected: updIng.rowsAffected });
    }

    await tx.commit();
    return { success: true, diagnostics };
  } catch (e: any) {
    await tx.rollback();
    throw e;
  }
}

// Normaliza cadenas (documentos, códigos) para usos en queries.
export function norm(value?: string | null): string {
  // quitar puntos, espacios y comas; devolver en mayúsculas para códigos
  return String(value ?? "").replace(/[.\s,]/g, "").trim();
}

/* Buscar MENNIT en MAEPAC por documento exacto */
export async function buscarMaepacPorDocumentoExact(mpcedu: string) {
  const pool = await getSQLPool();
  const req = pool.request();
  req.input("MPCEDU", sql.VarChar(100), mpcedu);
  try {
    const q = `SELECT MENNIT, MPCedu FROM MAEPAC WHERE MPCedu = @MPCEDU`;
    const res = await req.query(q);
    return res.recordset ?? [];
  } catch (err) {
    console.error("❌ Error al buscar MAEPAC exacto:", err);
    throw err;
  }
}

/* Buscar MAEPAC por MENNIT (código de contrato) exacto */
export async function buscarMaepacPorContratoExact(mennit: string) {
  const pool = await getSQLPool();
  const req = pool.request();
  req.input("MENNIT", sql.VarChar(100), String(mennit).trim());
  try {
    const q = `SELECT MENNIT, MPCedu FROM MAEPAC WHERE MENNIT = @MENNIT`;
    const res = await req.query(q);
    return res.recordset ?? [];
  } catch (err) {
    console.error("❌ Error al buscar MAEPAC por contrato (MENNIT):", err);
    throw err;
  }
}

/* Buscar ingresos por documento exacto (con filtros opcionales de fecha) */
export async function buscarIngresosPorDocumentoExact(MPCedu: string, ingYear?: number, ingMonth?: number, ingDay?: number) {
  const pool = await getSQLPool();
  const req = pool.request();
  req.input("MPCEDU", sql.VarChar(100), String(MPCedu).trim());
  if (typeof ingYear !== "undefined" && ingYear !== null) req.input("ING_YEAR", sql.Int, ingYear);
  if (typeof ingMonth !== "undefined" && ingMonth !== null) req.input("ING_MONTH", sql.Int, ingMonth);
  if (typeof ingDay !== "undefined" && ingDay !== null) req.input("ING_DAY", sql.Int, ingDay);

  let q = `SELECT * FROM INGRESOS WHERE MPCedu = @MPCEDU`;
  if (typeof ingYear !== "undefined" && ingYear !== null) q += ` AND YEAR(IngFecAdm) = @ING_YEAR`;
  if (typeof ingMonth !== "undefined" && ingMonth !== null) q += ` AND MONTH(IngFecAdm) = @ING_MONTH`;
  if (typeof ingDay !== "undefined" && ingDay !== null) q += ` AND DAY(IngFecAdm) = @ING_DAY`;

  try {
    const res = await req.query(q);
    return res.recordset ?? [];
  } catch (err) {
    console.error("❌ Error buscarIngresosPorDocumentoExact:", err);
    throw err;
  }
}

/* Buscar HCCOM1 por hisckey/MPcedu exacto (con filtros opcionales de año y rango HISCSEC) */
export async function buscarHcPorDocumentoExact(hisckey: string, hcYear?: number, hiscsecFrom?: number, hiscsecTo?: number) {
  const pool = await getSQLPool();
  const req = pool.request();
  req.input("HISCKEY", sql.VarChar(100), String(hisckey).trim());
  if (typeof hcYear !== "undefined" && hcYear !== null) req.input("HC_YEAR", sql.Int, hcYear);
  if (typeof hiscsecFrom !== "undefined" && hiscsecFrom !== null) req.input("HISCFROM", sql.Int, hiscsecFrom);
  if (typeof hiscsecTo !== "undefined" && hiscsecTo !== null) req.input("HISCTO", sql.Int, hiscsecTo);

  let q = `SELECT * FROM HCCOM1 WHERE hisckey = @HISCKEY`;
  if (typeof hcYear !== "undefined" && hcYear !== null) q += ` AND YEAR(hiscfk) = @HC_YEAR`;
  if (typeof hiscsecFrom !== "undefined" && typeof hiscsecTo !== "undefined" && hiscsecFrom !== null && hiscsecTo !== null) {
    q += ` AND (HISCSEC BETWEEN @HISCFROM AND @HISCTO)`;
  }

  try {
    const res = await req.query(q);
    return res.recordset ?? [];
  } catch (err) {
    console.error("❌ Error buscarHcPorDocumentoExact:", err);
    throw err;
  }
}

export async function buscarCitaPorNumero(pool: sql.ConnectionPool, citNum: string) {
    return pool.request()
        .input('citNum', citNum)
        .query(`
            SELECT * FROM CITMED WHERE CITNUM = @citNum;
            SELECT * FROM CITMED1 WHERE CITNUM = @citNum;
            SELECT * FROM CITMED2 WHERE CITNUM = @citNum;
            SELECT * FROM CITMED3 WHERE CITNUM = @citNum;
        `);
}

export async function buscarCtrlCitas(pool: sql.ConnectionPool, citNum: string) {
    return pool.request()
        .input('citNum', citNum)
        .query(`SELECT * FROM CTRLCITAS WHERE CITNUM = @citNum;`);
}

export async function buscarHcPorClave(pool: sql.ConnectionPool, hisckey: string, histipdoc?: string, hiscsec?: string) {
    const req = pool.request().input('hisckey', hisckey);
    let sql = `SELECT * FROM HCCOM5 WHERE HISCKEY = @hisckey`;
    if (histipdoc) { req.input('histipdoc', histipdoc); sql += ` AND HISTIPDOC = @histipdoc`; }
    if (hiscsec) { req.input('hiscsec', hiscsec); sql += ` AND HISCSEC = @hiscsec`; }
    sql += `; SELECT * FROM HCCOM51 WHERE HISCKEY = @hisckey` +
           (histipdoc ? ` AND HISTIPDOC = @histipdoc` : '') +
           (hiscsec ? ` AND HISCSEC = @hiscsec` : '') + `;`;
    return req.query(sql);
}

export async function applyDesconfirmarCita(pool: sql.ConnectionPool, params: {
    citNum: string,
    hisckey?: string,
    histipdoc?: string,
    hiscsec?: string,
    citpro?: string
}) {
    const tx = pool.transaction();
    await tx.begin();
    try {
        const r = tx.request().input('citNum', params.citNum);
        await r.query(`
            UPDATE CITMED SET CITESTP = 'R', CITCANCEP = 'N' WHERE CITNUM = @citNum;
            UPDATE CITMED1 SET CITESTA = 'R', CITCANCE = 'N' WHERE CITNUM = @citNum;
            UPDATE CITMED3 SET CITPROEST = 'R' WHERE CITNUM = @citNum;
            UPDATE CITMED2 SET CITCANCEM = 'N' WHERE CITNUM = @citNum;
        `);

        // delete control rows where status is not 'R'
        await tx.request().input('citNum', params.citNum)
            .query(`DELETE FROM CTRLCITAS WHERE CITNUM = @citNum AND CITSTSCIT <> 'R';`);

        // optional HC updates if provided
        if (params.hisckey && params.citpro) {
            const req2 = tx.request()
                .input('hisckey', params.hisckey)
                .input('histipdoc', params.histipdoc || '')
                .input('hiscsec', params.hiscsec || '')
                .input('citpro', params.citpro);

            await req2.query(`
                UPDATE HCCOM5
                SET HCPRSTGR = 'O'
                WHERE HISCKEY = @hisckey
                  AND (@histipdoc = '' OR HISTIPDOC = @histipdoc)
                  AND (@hiscsec = '' OR HISCSEC = @hiscsec)
                  AND HCPRCCOD = @citpro;

                UPDATE HCCOM51
                SET HCPRCEST = 'O'
                WHERE HISCKEY = @hisckey
                  AND (@histipdoc = '' OR HISTIPDOC = @histipdoc)
                  AND (@hiscsec = '' OR HISCSEC = @hiscsec)
                  AND HCPRCCOD = @citpro;
            `);
        }

        await tx.commit();
        return { ok: true };
    } catch (err) {
        await tx.rollback();
        throw err;
    }
}

export async function buscarCitasDesde(pool: any, dateFrom: string = "20240708", dateTo: string = "20991231", states: string = "R,C,I,N") {
  const req = pool.request();
  req.input("dateFrom", sql.VarChar(20), dateFrom);
  req.input("dateTo", sql.VarChar(20), dateTo);
  req.input("states", sql.VarChar(100), states);

  const q = `
    SELECT DISTINCT
      c.citnum AS num_cita,
      c.cittipdoc AS tipo_documento,
      c.citced AS cedula,
      cb.MPNOMC AS nombre,
      CASE 
        WHEN c.citesta = 'R' THEN 'RESERVADA' 
        WHEN c.citesta = 'C' THEN 'CONFIRMADA' 
        WHEN c.citesta = 'I' THEN 'INCUMPLIDA' 
        WHEN c.citesta = 'N' THEN 'CANCELADA' 
        ELSE c.citesta END AS estado_cita,
      (SELECT TOP 1 m2.menome
       FROM citmed2 c2a
       INNER JOIN maeesp m2 ON c2a.mecode = m2.mecode
       WHERE c2a.citnum = c.citnum AND c2a.citemp = c.citemp AND c2a.citsed = c.citsed
      ) AS especialidad,
      CAST(c.CitFecPa AS DATE) AS fecha_cita,
      c.CitHorIPa AS hora_cita,
      (SELECT STUFF((
         SELECT DISTINCT ', ' + ISNULL(md2.mmnomm,'')
         FROM citmed2 c2b
         INNER JOIN maemed1 md2 ON c2b.MMCODM = md2.mmcodm
         WHERE c2b.citnum = c.citnum AND c2b.citemp = c.citemp AND c2b.citsed = c.citsed
         FOR XML PATH(''), TYPE).value('.', 'nvarchar(max)'), 1, 2, '')
      ) AS especialistas,
      (SELECT STUFF((
         SELECT ', ' + ISNULL(mp2.prnomb,'')
         FROM citmed3 c3b
         LEFT JOIN maepro mp2 ON c3b.citprocod = mp2.prcodi
         WHERE c3b.citnum = c.citnum AND c3b.citemp = c.citemp AND c3b.citsed = c.citsed
         FOR XML PATH(''), TYPE).value('.', 'nvarchar(max)'), 1, 2, '')
      ) AS procedimientos,
      (SELECT STUFF((
         SELECT ', ' + ISNULL(c3b.CitProCod,'')
         FROM citmed3 c3b
         WHERE c3b.citnum = c.citnum AND c3b.citemp = c.citemp AND c3b.citsed = c.citsed
         FOR XML PATH(''), TYPE).value('.', 'nvarchar(max)'), 1, 2, '')
      ) AS codigos_procedimiento
    FROM citmed1 c
    INNER JOIN CAPBAS cb ON c.citced = cb.MPCedu AND c.cittipdoc = cb.MPTDoc
    WHERE CAST(c.CitFecPa AS DATE) BETWEEN CONVERT(date, @dateFrom, 112) AND CONVERT(date, @dateTo, 112)
      AND c.citesta IN (SELECT value FROM STRING_SPLIT(@states, ','));
  `;

  const res = await req.query(q);
  return res.recordset ?? [];
}

export async function buscarCitasPorCedulaEnCITMED3(pool: any, cedula: string) {
  const req = pool.request();
  req.input("cedula", sql.VarChar(50), cedula);
  const q = `SELECT * FROM CITMED3 c WHERE c.citced = @cedula;`;
  const res = await req.query(q);
  return res.recordset;
}

export async function listarMaepro(pool: any) {
  const req = pool.request();
  const q = `SELECT * FROM maepro;`;
  const res = await req.query(q);
  return res.recordset;
}
