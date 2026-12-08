-- Shield stays off sale until event ingestion and finalization share a receipt boundary.
update public.store_catalog set for_sale=true where sku in ('exp_boost_common','exp_boost_rare','exp_boost_epic');
