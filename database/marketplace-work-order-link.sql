SET @mp_sql=IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='marketplace_bookings' AND COLUMN_NAME='work_order_id'),'SELECT 1','ALTER TABLE marketplace_bookings ADD COLUMN work_order_id INT NULL');
PREPARE mp_upgrade FROM @mp_sql; EXECUTE mp_upgrade; DEALLOCATE PREPARE mp_upgrade;
SET @mp_sql=IF(EXISTS(SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='marketplace_bookings' AND INDEX_NAME='marketplace_booking_work_order'),'SELECT 1','ALTER TABLE marketplace_bookings ADD INDEX marketplace_booking_work_order(work_order_id)');
PREPARE mp_upgrade FROM @mp_sql; EXECUTE mp_upgrade; DEALLOCATE PREPARE mp_upgrade;
