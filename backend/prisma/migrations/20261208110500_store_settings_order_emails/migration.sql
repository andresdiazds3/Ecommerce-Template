-- Correo de notificación de nuevos pedidos al dueño y plantilla editable de correo Contraentrega.
ALTER TABLE "store_settings"
ADD COLUMN "cod_email_message_template" TEXT,
ADD COLUMN "order_notification_email" TEXT;
