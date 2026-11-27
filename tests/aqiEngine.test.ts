import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateSubIndex,
  computeAqiFromConcentrations,
  convertUgm3ForStandard,
} from '../src/domain/aqiEngine.ts';

describe('AQI Engine — Deterministic Standards & Breakpoints', () => {
  it('computes US EPA 2024 PM2.5 Good, Moderate, and Severe boundaries accurately', () => {
    assert.equal(calculateSubIndex('pm25', 9.0, 'US_EPA'), 50);
    assert.equal(calculateSubIndex('pm25', 9.1, 'US_EPA'), 51);
    assert.equal(calculateSubIndex('pm25', 35.4, 'US_EPA'), 100);
    assert.equal(calculateSubIndex('pm25', 35.5, 'US_EPA'), 101);
    assert.equal(calculateSubIndex('pm25', 225.5, 'US_EPA'), 301);
    assert.equal(calculateSubIndex('pm25', 500, 'US_EPA'), 500);
  });

  it('computes all 6 pollutants under both US EPA and India CPCB standards', () => {
    const sample = {
      pm25: 50,
      pm10: 120,
      o3: 110,
      no2: 90,
      so2: 60,
      co: 1500,
    };
    const us = computeAqiFromConcentrations(sample, 'US_EPA');
    const inCpcb = computeAqiFromConcentrations(sample, 'INDIA_CPCB');

    assert.equal(us.validPollutantsCount, 6);
    assert.equal(inCpcb.validPollutantsCount, 6);
    assert.ok(us.subIndices.o3 !== null && us.subIndices.no2 !== null && us.subIndices.so2 !== null && us.subIndices.co !== null);
    assert.ok(inCpcb.subIndices.o3 !== null && inCpcb.subIndices.no2 !== null && inCpcb.subIndices.so2 !== null && inCpcb.subIndices.co !== null);
  });

  it('never mixes US EPA and India CPCB standards for identical PM2.5 concentrations', () => {
    const us = computeAqiFromConcentrations({ pm25: 45 }, 'US_EPA');
    const inCpcb = computeAqiFromConcentrations({ pm25: 45 }, 'INDIA_CPCB');

    assert.equal(us.category, 'Unhealthy for Sensitive Groups');
    assert.ok(us.aqi !== null && us.aqi > 100);

    assert.equal(inCpcb.category, 'Satisfactory');
    assert.ok(inCpcb.aqi !== null && inCpcb.aqi <= 100);
  });

  it('records methodological limitations for hourly snapshots and sparse pollutant data', () => {
    const sparseCpcb = computeAqiFromConcentrations({ o3: 40 }, 'INDIA_CPCB', {
      isHourlySnapshot: true,
    });
    assert.equal(sparseCpcb.limitations.length, 3);
    assert.ok(sparseCpcb.limitations.some((l) => l.includes('hourly')));
    assert.ok(sparseCpcb.limitations.some((l) => l.includes('1 of 6')));
    assert.ok(sparseCpcb.limitations.some((l) => l.includes('PM2.5 or PM10')));
  });

  it('rejects negative, NaN, Infinite, and out-of-range concentrations cleanly', () => {
    assert.equal(calculateSubIndex('pm25', -5, 'US_EPA'), null);
    assert.equal(calculateSubIndex('pm25', Number.NaN, 'US_EPA'), null);
    assert.equal(calculateSubIndex('pm25', Number.POSITIVE_INFINITY, 'US_EPA'), null);
    assert.equal(calculateSubIndex('pm25', 60000, 'US_EPA'), null);
    assert.equal(calculateSubIndex('pm25', null, 'US_EPA'), null);
  });

  it('converts CO ug/m3 appropriately for US EPA (ppm) and India CPCB (mg/m3)', () => {
    const usCo = convertUgm3ForStandard('co', 1145, 'US_EPA');
    const inCo = convertUgm3ForStandard('co', 1000, 'INDIA_CPCB');

    assert.equal(usCo.unit, 'ppm');
    assert.equal(Math.round(usCo.value * 10) / 10, 1.0);
    assert.equal(inCo.unit, 'mg/m³');
    assert.equal(inCo.value, 1.0);
  });

  it('identifies dominant pollutant and unavailable state when all pollutants are null', () => {
    const valid = computeAqiFromConcentrations({ pm25: 20, pm10: 180 }, 'US_EPA');
    assert.equal(valid.dominantPollutant, 'pm10');
    assert.equal(valid.validPollutantsCount, 2);

    const empty = computeAqiFromConcentrations({}, 'US_EPA');
    assert.equal(empty.aqi, null);
    assert.equal(empty.category, 'Unavailable');
    assert.equal(empty.dominantPollutant, null);
  });
});
