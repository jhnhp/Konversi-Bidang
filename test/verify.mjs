import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const JSZip = require("../assets/jszip.min.js");
const Engine = require("../assets/shp-engine.js");

const inputZipPath =
  process.argv[2] || "/home/jhn/projects/SPPR/Mitraeka/shp/MusiRawasUtara/bidang_musi_utara.zip";

if (!fs.existsSync(inputZipPath)) {
  console.error(`Input ZIP tidak ditemukan: ${inputZipPath}`);
  process.exit(1);
}

function readZipAsGeoJson(zipBytes, label) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `konversi-bidang-${label}-`));
  try {
    const zipFile = path.join(tmpDir, `${label}.zip`);
    fs.writeFileSync(zipFile, zipBytes);
    execFileSync("unzip", ["-q", zipFile, "-d", path.join(tmpDir, "ex")]);

    const extractedDir = path.join(tmpDir, "ex");
    function walkFiles(dir) {
      let acc = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) acc = acc.concat(walkFiles(full));
        else acc.push(full);
      }
      return acc;
    }
    const allFiles = walkFiles(extractedDir);
    const shpPath = allFiles.find((f) => f.toLowerCase().endsWith(".shp"));
    assert.ok(shpPath, `${label}: .shp tidak ditemukan`);
    const stemPath = shpPath.slice(0, -4);
    for (const ext of [".shx", ".dbf", ".prj", ".cpg"]) {
      assert.ok(
        allFiles.some((f) => f.toLowerCase() === (stemPath + ext).toLowerCase()),
        `${label}: ${path.basename(stemPath)}${ext} tidak ditemukan`
      );
    }

    const ogrInfo = execFileSync("ogrinfo", ["-so", "-al", shpPath], { encoding: "utf8" });
    const gjPath = path.join(tmpDir, `${label}.geojson`);
    execFileSync("ogr2ogr", ["-f", "GeoJSON", "-t_srs", "EPSG:4326", gjPath, shpPath]);
    const gj = JSON.parse(fs.readFileSync(gjPath, "utf8"));
    return { gj, ogrInfo, files: allFiles };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function run() {
  const buf = fs.readFileSync(inputZipPath);
  const origGeoJson = readZipAsGeoJson(buf, "orig").gj;

  const inspection = await Engine.inspectShpZip(buf, JSZip);
  console.log("Inspection:", {
    layerName: inspection.layerName,
    numRecords: inspection.numRecords,
    crs: inspection.prjInfo.name,
    isWgs84: inspection.prjInfo.isWgs84,
    activeIdColumn: inspection.activeIdColumn,
    activeIdStats: inspection.activeIdStats,
    spatialJoinDetected: inspection.spatialJoinDetected,
    spatialJoinOwnerMatches: inspection.spatialJoinOwnerMatches,
  });

  assert.equal(inspection.numRecords, origGeoJson.features.length, "Jumlah fitur harus sama dengan ogr2ogr");

  for (const mode of ["fix_id", "add_id_bidang", "regenerate_id"]) {
    console.log(`\n--- Testing mode: ${mode} ---`);
    const out = await Engine.buildOutputZips(
      inspection,
      {
        mode,
        keepSpatialJoinOwner: true,
        generateBaseline: true,
        generateNoGeom: true,
        outputType: "uint8array",
      },
      JSZip
    );

    assert.ok(out.baseline && out.noGeom, "Kedua ZIP harus terbentuk");
    assert.equal(out.idPlan.stats.uniqueTotal, inspection.numRecords);

    const baseRes = readZipAsGeoJson(out.baseline.data, `${mode}-baseline`);
    const noGeomRes = readZipAsGeoJson(out.noGeom.data, `${mode}-nogeom`);

    assert.equal(baseRes.gj.features.length, inspection.numRecords, "Baseline jumlah fitur cocok");
    assert.equal(noGeomRes.gj.features.length, inspection.numRecords, "No-geom jumlah fitur cocok");

    // Verify all baseline features have geometry, all no_geom features have null geometry
    const baseWithGeom = baseRes.gj.features.filter((f) => f.geometry !== null).length;
    const noGeomWithGeom = noGeomRes.gj.features.filter((f) => f.geometry !== null).length;
    assert.equal(baseWithGeom, inspection.numRecords, "Semua fitur baseline harus ber-geometri");
    assert.equal(noGeomWithGeom, 0, "Semua fitur no_geom harus tanpa geometri");

    // Verify target ID column uniqueness & 100% parity between baseline and no_geom
    const targetCol = out.idPlan.targetColumnName;
    const baseIds = baseRes.gj.features.map((f) => {
      const key = Object.keys(f.properties).find((k) => k.toLowerCase() === targetCol.toLowerCase());
      return String(f.properties[key] || "").trim().toUpperCase();
    });
    const noGeomIds = noGeomRes.gj.features.map((f) => {
      const key = Object.keys(f.properties).find((k) => k.toLowerCase() === targetCol.toLowerCase());
      return String(f.properties[key] || "").trim().toUpperCase();
    });

    assert.equal(new Set(baseIds).size, inspection.numRecords, "Semua ID baseline harus unik");
    assert.ok(baseIds.every((id) => id.length >= 1), "Tidak boleh ada ID kosong");
    assert.deepEqual(baseIds, noGeomIds, "ID baseline dan no_geom harus 100% identik per baris");

    // Verify untouched attributes (e.g. NIB, WADMPR, LUASTERTUL) match original verbatim
    for (let i = 0; i < inspection.numRecords; i++) {
      assert.equal(baseRes.gj.features[i].properties.NIB, origGeoJson.features[i].properties.NIB);
      assert.equal(noGeomRes.gj.features[i].properties.NIB, origGeoJson.features[i].properties.NIB);
      assert.equal(baseRes.gj.features[i].properties.WADMPR, origGeoJson.features[i].properties.WADMPR);
      assert.equal(baseRes.gj.features[i].properties.LUASTERTUL, origGeoJson.features[i].properties.LUASTERTUL);
    }

    // Verify WGS 84 in ogrinfo for no_geom
    assert.match(noGeomRes.ogrInfo, /WGS 84|4326/i, "no_geom .prj harus WGS 84");

    console.log(
      `PASS [${mode}]: col=${targetCol}, kept=${out.idPlan.stats.kept}, reassigned=${out.idPlan.stats.reassigned}, ` +
        `baseline=${out.baseline.size} B, no_geom=${out.noGeom.size} B`
    );
  }

  console.log("\nSEMUA PENGUJIAN LULUS.");
}

run().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
