import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('../../data_Schedule/live/2621/',import.meta.url);
test('live snapshot is complete for all 31 SIS subjects and every class detail reconciles to verified search counts',()=>{
  const manifest=JSON.parse(readFileSync(new URL('manifest.json',root),'utf8'));
  assert.equal(manifest.complete,true);assert.equal(manifest.term,'2621');assert.equal(manifest.subjects.length,31);
  assert.equal(new Set(manifest.subjects.map(subject=>subject.code)).size,31);
  const crns=new Set();let closed=0,full=0,total=0;
  for(const subject of manifest.subjects){
    const courses=JSON.parse(readFileSync(new URL(subject.code+'.json',root),'utf8'));
    assert.equal(courses.length,subject.courses);assert.equal(courses.flatMap(course=>course.sections).length,subject.sections);
    for(const course of courses){assert.ok(course.courseCode.startsWith(subject.code+' '));assert.ok(course.courseName);assert.ok(Number.isFinite(course.credits)&&course.credits>=0);
      const publishedUnits=course.sections.filter(section=>section.units!==undefined).map(section=>section.units);
      assert.ok(publishedUnits.length>0);assert.equal(course.credits,Math.max(...publishedUnits),`${course.courseCode} must use academic units rather than a zero-credit component`);
      for(const section of course.sections){total++;assert.match(section.crn,/^\d+$/);assert.ok(!crns.has(section.crn),`Duplicate class ${section.crn}`);crns.add(section.crn);
        assert.ok(['open','closed','waitlist'].includes(section.status));assert.equal(typeof section.enrollmentRequirements,'string');assert.ok(Array.isArray(section.meetings));assert.ok(section.meetings.length>0);
        assert.ok(section.maxSeats===null||Number.isInteger(section.maxSeats));assert.ok(section.availableSeats===null||Number.isInteger(section.availableSeats));
        assert.ok(section.campusCode);if(section.status==='closed')closed++;if(section.availableSeats===0)full++;
      }
    }
  }
  assert.equal(total,532);assert.ok(closed>0);assert.ok(full>0);
});
