ALTER TABLE public.products ADD COLUMN materials text[] NOT NULL DEFAULT '{}';
UPDATE public.products SET materials = ARRAY[material] WHERE cardinality(materials) = 0;
CREATE INDEX products_materials_gin ON public.products USING gin (materials);
COMMENT ON COLUMN public.products.material IS 'Primary material (first of materials); kept for compatibility. Use materials.';