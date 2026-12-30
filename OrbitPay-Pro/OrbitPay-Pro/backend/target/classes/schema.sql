CREATE TABLE IF NOT EXISTS wallet (
 handle VARCHAR(24) PRIMARY KEY,
 display_name VARCHAR(50) NOT NULL,
 frozen BOOLEAN NOT NULL DEFAULT FALSE,
 email VARCHAR(160) UNIQUE,
 pass_hash VARCHAR(100),
 paise BIGINT NOT NULL,
 demo BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE TABLE IF NOT EXISTS payment (
 ref CHAR(36) PRIMARY KEY,
 sender VARCHAR(24) NOT NULL,
 recipient VARCHAR(24) NOT NULL,
 paise BIGINT NOT NULL,
 memo VARCHAR(80) NOT NULL,
 score DOUBLE NOT NULL,
 held BOOLEAN NOT NULL,
 decision VARCHAR(16) NOT NULL DEFAULT 'sent',
 evidence TEXT,
 reviewed BIGINT,
 posted BIGINT,
 created BIGINT NOT NULL,
 FOREIGN KEY (sender) REFERENCES wallet(handle),
 FOREIGN KEY (recipient) REFERENCES wallet(handle),
 INDEX (sender,created), INDEX (recipient,created)
);
INSERT IGNORE INTO wallet(handle,display_name,paise,demo) VALUES
('jyotiba','Jyotiba Lokhande',10000000,true),('anaya','Anaya Rao',10000000,true),
('kabir','Kabir Shah',10000000,true),('meera','Meera Joshi',10000000,true),
('rohan','Rohan Patil',10000000,true),('sara','Sara Ali',10000000,true);

CREATE TABLE IF NOT EXISTS checkout_test (
 order_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 owner_id VARCHAR(24) NOT NULL,
 paise BIGINT NOT NULL,
 payment_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin UNIQUE,
 phase VARCHAR(24) NOT NULL DEFAULT 'created',
 created_ms BIGINT NOT NULL,
 FOREIGN KEY(owner_id) REFERENCES wallet(handle),
 INDEX(owner_id,created_ms)
);
CREATE TABLE IF NOT EXISTS audit_event (
 event_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 action_name VARCHAR(32) NOT NULL,
 target_id VARCHAR(48) NOT NULL,
 event_ms BIGINT NOT NULL
);
