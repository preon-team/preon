export const storeLock = 719043870;

export const createRecords = `
  CREATE TABLE IF NOT EXISTS ojt_records (
    company_id text NOT NULL,
    collection text NOT NULL,
    id text NOT NULL,
    position bigint GENERATED ALWAYS AS IDENTITY,
    body jsonb NOT NULL,
    PRIMARY KEY (company_id, collection, id),
    CHECK (jsonb_typeof(body) = 'object' AND (body->>'id') IS NOT DISTINCT FROM id AND (body->>'companyId') IS NOT DISTINCT FROM company_id)
  );
  CREATE INDEX IF NOT EXISTS ojt_records_company_order ON ojt_records (company_id, collection, position);
  REVOKE ALL ON ojt_records FROM PUBLIC;
`;
