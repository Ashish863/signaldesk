CREATE TABLE public.incidents (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    opened_by_check_id BIGINT NOT NULL REFERENCES public.checks(id),
    resolved_by_check_id BIGINT REFERENCES public.checks(id)
);