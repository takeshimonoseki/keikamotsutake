import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignActive, campaignFare } from '../src/lib/yearEndCampaign.ts';
test('JST boundary is independent of device timezone', () => {
 assert.equal(campaignActive(Date.parse('2026-12-27T14:59:59.999Z')),false);
 assert.equal(campaignActive(Date.parse('2026-12-27T15:00:00Z')),true);
 assert.equal(campaignActive(Date.parse('2027-01-03T14:59:59.999Z')),true);
 assert.equal(campaignActive(Date.parse('2027-01-03T15:00:00Z')),false);
});
test('approved progressive prices and fractional km', () => {
 for (const [km,yen] of [[0,8000],[10,8000],[15,9400],[50,19200],[70,24000],[75,25200],[100,31200],[350,81200],[10.01,8300],[50.01,19400]]) assert.equal(campaignFare(km),yen);
 assert.equal(campaignFare(-1),null); assert.equal(campaignFare(NaN),null);
});
