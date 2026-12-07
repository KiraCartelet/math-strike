import test from 'node:test';
import assert from 'node:assert/strict';
import {canEnterTopFive} from '../src/score-record.js';
test('返回首页的上榜提示与服务器分数优先、时长次之规则一致',()=>{const entries=[500,400,300,200,100].map(score=>({score,time:60}));assert.equal(canEnterTopFive(0,120,[]),false);assert.equal(canEnterTopFive(50,120,entries.slice(0,4)),true);assert.equal(canEnterTopFive(50,120,entries),false);assert.equal(canEnterTopFive(100,60.99,entries),false);assert.equal(canEnterTopFive(100,61,entries),true);assert.equal(canEnterTopFive(150,1,entries),true);assert.deepEqual(entries.map(e=>e.score),[500,400,300,200,100]);});
