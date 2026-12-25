import { parseColumnDataType, toColumnDataType } from './column-data-type';

describe('parseColumnDataType', () => {
  it.each([
    ['UUID', 'UUID'],
    ['string', 'STRING'],
    ['varchar', 'STRING'],
    ['VARCHAR(255)', 'STRING'],
    ['character varying', 'STRING'],
    ['enum', 'STRING'],
    ['int', 'INTEGER'],
    ['bigint unsigned', 'INTEGER'],
    ['int4', 'INTEGER'],
    ['serial', 'INTEGER'],
    ['tinyint(4)', 'INTEGER'],
    ['tinyint(1)', 'BOOLEAN'],
    ['bool', 'BOOLEAN'],
    ['decimal(10, 2)', 'FLOAT'],
    ['double precision', 'FLOAT'],
    ['number', 'FLOAT'],
    ['timestamp', 'DATETIME'],
    ['timestamp with time zone', 'DATETIME'],
    ['timestamptz', 'DATETIME'],
    ['datetime', 'DATETIME'],
    ['time', 'DATETIME'],
    ['date', 'DATE'],
    ['jsonb', 'JSON'],
    ['longtext', 'TEXT'],
    ['uniqueidentifier', 'UUID'],
    ['char(36)', 'UUID'],
    ['char(10)', 'STRING'],
  ])('%s → %s', (sql, expected) => {
    expect(parseColumnDataType(sql)).toBe(expected);
  });

  it.each(['interval', 'point', 'bytea', 'ほげ', ''])('対応する型が無い「%s」は null', (sql) => {
    expect(parseColumnDataType(sql)).toBeNull();
  });

  it('toColumnDataType は分からない型を STRING にする', () => {
    expect(toColumnDataType('interval')).toBe('STRING');
    expect(toColumnDataType(undefined)).toBe('STRING');
    expect(toColumnDataType('int')).toBe('INTEGER');
  });
});
