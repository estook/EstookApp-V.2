-- Deshace la 0175: se olvida con qué papel llegó cada compra. Las compras, sus líneas y lo que
-- movieron en el almacén se quedan igual; los tiques vuelven a verse como albaranes.

alter table estook.albaran drop constraint albaran_papel;
alter table estook.albaran drop column papel;
