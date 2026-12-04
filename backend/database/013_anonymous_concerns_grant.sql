-- The anonymity flag already exists. Let the runtime read it for case redaction.
GRANT SELECT (is_anonymous) ON public.concerns TO safespeak_app;
