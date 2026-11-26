CREATE TABLE cms_schema (version INTEGER PRIMARY KEY CHECK (version > 0));
INSERT INTO cms_schema (version) VALUES (1);
