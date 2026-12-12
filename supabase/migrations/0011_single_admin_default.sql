-- While the platform is being tried out, a new company starts with the single
-- administrator setting: an administrator may approve their own work, and each
-- such approval is marked SoD waived. Switch a company to 'enforced' in Settings
-- before real SOX work is done in it. Companies that already exist are not changed.
alter table public.organisations alter column sod_mode set default 'single_admin';
