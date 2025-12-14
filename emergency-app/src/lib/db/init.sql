-- Emergency Services Database Initialization
-- SQLite Schema

-- Core Tables
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    badge_number TEXT,
    role TEXT NOT NULL CHECK(role IN ('admin', 'dispatcher', 'supervisor', 'officer', 'medic', 'firefighter', 'sar_member', 'civil_defense')),
    agency_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive', 'suspended')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (agency_id) REFERENCES agencies(id)
);

CREATE TABLE IF NOT EXISTS agencies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('police', 'fire', 'ems', 'sar', 'civil_defense', 'multi')),
    address TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    jurisdiction TEXT NOT NULL,
    settings TEXT DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS permissions (
    id TEXT PRIMARY KEY,
    role TEXT NOT NULL,
    module TEXT NOT NULL,
    can_read INTEGER NOT NULL DEFAULT 0,
    can_write INTEGER NOT NULL DEFAULT 0,
    can_delete INTEGER NOT NULL DEFAULT 0,
    can_admin INTEGER NOT NULL DEFAULT 0,
    UNIQUE(role, module)
);

-- Call Center & Dispatch
CREATE TABLE IF NOT EXISTS calls (
    id TEXT PRIMARY KEY,
    call_number TEXT UNIQUE NOT NULL,
    caller_name TEXT,
    caller_phone TEXT NOT NULL,
    caller_location TEXT,
    call_type TEXT NOT NULL CHECK(call_type IN ('emergency', 'non_emergency', 'admin')),
    priority INTEGER NOT NULL CHECK(priority BETWEEN 1 AND 5),
    nature TEXT NOT NULL,
    notes TEXT DEFAULT '',
    received_by TEXT NOT NULL,
    received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ended_at TEXT,
    duration INTEGER,
    recording_path TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'dispatched', 'completed', 'cancelled')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (received_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS incidents (
    id TEXT PRIMARY KEY,
    incident_number TEXT UNIQUE NOT NULL,
    call_id TEXT,
    type TEXT NOT NULL CHECK(type IN ('police', 'fire', 'medical', 'rescue', 'hazmat', 'other')),
    category TEXT NOT NULL,
    priority INTEGER NOT NULL CHECK(priority BETWEEN 1 AND 5),
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'dispatched', 'enroute', 'onscene', 'resolved', 'cancelled')),
    location_address TEXT NOT NULL,
    location_lat REAL,
    location_lng REAL,
    description TEXT NOT NULL,
    notes TEXT DEFAULT '',
    created_by TEXT NOT NULL,
    assigned_units TEXT DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    dispatched_at TEXT,
    resolved_at TEXT,
    FOREIGN KEY (call_id) REFERENCES calls(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS units (
    id TEXT PRIMARY KEY,
    unit_number TEXT UNIQUE NOT NULL,
    agency_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('patrol', 'ambulance', 'engine', 'ladder', 'rescue', 'hazmat', 'command', 'support')),
    status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'dispatched', 'enroute', 'onscene', 'busy', 'offline')),
    current_location_lat REAL,
    current_location_lng REAL,
    assigned_personnel TEXT DEFAULT '[]',
    equipment TEXT DEFAULT '{}',
    last_updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (agency_id) REFERENCES agencies(id)
);

CREATE TABLE IF NOT EXISTS unit_logs (
    id TEXT PRIMARY KEY,
    unit_id TEXT NOT NULL,
    incident_id TEXT,
    status TEXT NOT NULL,
    location_lat REAL,
    location_lng REAL,
    notes TEXT DEFAULT '',
    logged_by TEXT NOT NULL,
    logged_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (unit_id) REFERENCES units(id),
    FOREIGN KEY (incident_id) REFERENCES incidents(id),
    FOREIGN KEY (logged_by) REFERENCES users(id)
);

-- Police Module
CREATE TABLE IF NOT EXISTS police_cases (
    id TEXT PRIMARY KEY,
    case_number TEXT UNIQUE NOT NULL,
    incident_id TEXT,
    type TEXT NOT NULL CHECK(type IN ('investigation', 'arrest', 'citation', 'warrant', 'other')),
    classification TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'under_investigation', 'closed', 'suspended')),
    primary_officer TEXT NOT NULL,
    assigned_officers TEXT DEFAULT '[]',
    suspects TEXT DEFAULT '[]',
    victims TEXT DEFAULT '[]',
    witnesses TEXT DEFAULT '[]',
    narrative TEXT DEFAULT '',
    evidence_ids TEXT DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    closed_at TEXT,
    FOREIGN KEY (incident_id) REFERENCES incidents(id),
    FOREIGN KEY (primary_officer) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS evidence (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL,
    evidence_number TEXT UNIQUE NOT NULL,
    type TEXT NOT NULL,
    description TEXT NOT NULL,
    location_found TEXT NOT NULL,
    collected_by TEXT NOT NULL,
    collected_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    chain_of_custody TEXT DEFAULT '[]',
    storage_location TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'collected' CHECK(status IN ('collected', 'stored', 'analyzed', 'released', 'destroyed')),
    photos TEXT DEFAULT '[]',
    FOREIGN KEY (case_id) REFERENCES police_cases(id),
    FOREIGN KEY (collected_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS patrol_logs (
    id TEXT PRIMARY KEY,
    officer_id TEXT NOT NULL,
    unit_id TEXT NOT NULL,
    shift_start TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    shift_end TEXT,
    activities TEXT DEFAULT '[]',
    mileage_start REAL,
    mileage_end REAL,
    notes TEXT DEFAULT '',
    FOREIGN KEY (officer_id) REFERENCES users(id),
    FOREIGN KEY (unit_id) REFERENCES units(id)
);

-- Fire Module
CREATE TABLE IF NOT EXISTS fire_incidents (
    id TEXT PRIMARY KEY,
    incident_id TEXT NOT NULL,
    fire_type TEXT NOT NULL CHECK(fire_type IN ('structure', 'vehicle', 'wildland', 'hazmat', 'rescue', 'other')),
    alarm_level INTEGER NOT NULL DEFAULT 1,
    origin TEXT NOT NULL,
    cause TEXT,
    suppression_method TEXT NOT NULL,
    estimated_damage REAL,
    injuries INTEGER DEFAULT 0,
    fatalities INTEGER DEFAULT 0,
    exposures TEXT DEFAULT '[]',
    weather_conditions TEXT DEFAULT '',
    narrative TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (incident_id) REFERENCES incidents(id)
);

CREATE TABLE IF NOT EXISTS fire_apparatus (
    id TEXT PRIMARY KEY,
    apparatus_number TEXT UNIQUE NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('engine', 'ladder', 'rescue', 'tanker', 'brush', 'command')),
    status TEXT NOT NULL DEFAULT 'in_service' CHECK(status IN ('in_service', 'out_of_service', 'maintenance', 'reserve')),
    water_capacity REAL,
    pump_capacity REAL,
    ladder_length REAL,
    last_service TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    mileage REAL DEFAULT 0,
    equipment TEXT DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS hydrants (
    id TEXT PRIMARY KEY,
    hydrant_number TEXT UNIQUE NOT NULL,
    location_address TEXT NOT NULL,
    location_lat REAL NOT NULL,
    location_lng REAL NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('wet', 'dry')),
    flow_rate REAL NOT NULL,
    pressure REAL NOT NULL,
    condition TEXT NOT NULL DEFAULT 'good' CHECK(condition IN ('good', 'fair', 'poor', 'out_of_service')),
    last_inspection TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notes TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS fire_inspections (
    id TEXT PRIMARY KEY,
    property_address TEXT NOT NULL,
    property_type TEXT NOT NULL,
    inspector_id TEXT NOT NULL,
    inspection_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    violations TEXT DEFAULT '[]',
    status TEXT NOT NULL CHECK(status IN ('passed', 'failed', 'reinspection_required')),
    notes TEXT DEFAULT '',
    photos TEXT DEFAULT '[]',
    FOREIGN KEY (inspector_id) REFERENCES users(id)
);

-- EMS/Ambulance Module
CREATE TABLE IF NOT EXISTS patient_care_reports (
    id TEXT PRIMARY KEY,
    pcr_number TEXT UNIQUE NOT NULL,
    incident_id TEXT NOT NULL,
    patient_name TEXT NOT NULL,
    patient_age INTEGER,
    patient_gender TEXT CHECK(patient_gender IN ('male', 'female', 'other')),
    patient_dob TEXT,
    chief_complaint TEXT NOT NULL,
    vital_signs TEXT DEFAULT '[]',
    medications_administered TEXT DEFAULT '[]',
    procedures TEXT DEFAULT '[]',
    allergies TEXT DEFAULT '',
    medical_history TEXT DEFAULT '',
    assessment TEXT NOT NULL,
    treatment TEXT NOT NULL,
    disposition TEXT NOT NULL CHECK(disposition IN ('transported', 'refused', 'deceased', 'cancelled')),
    transport_destination TEXT,
    provider_id TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (incident_id) REFERENCES incidents(id),
    FOREIGN KEY (provider_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS medical_inventory (
    id TEXT PRIMARY KEY,
    item_name TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN ('medication', 'equipment', 'supply')),
    quantity REAL NOT NULL,
    unit_of_measure TEXT NOT NULL,
    expiration_date TEXT,
    location TEXT NOT NULL,
    reorder_level REAL NOT NULL,
    cost_per_unit REAL,
    last_restocked TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ambulance_units (
    id TEXT PRIMARY KEY,
    unit_id TEXT NOT NULL,
    als_level INTEGER NOT NULL DEFAULT 0,
    equipment_list TEXT DEFAULT '{}',
    medications_onboard TEXT DEFAULT '{}',
    last_inspection TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    inspection_status TEXT NOT NULL DEFAULT 'current' CHECK(inspection_status IN ('current', 'due', 'overdue')),
    FOREIGN KEY (unit_id) REFERENCES units(id)
);

-- Search & Rescue Module
CREATE TABLE IF NOT EXISTS sar_missions (
    id TEXT PRIMARY KEY,
    mission_number TEXT UNIQUE NOT NULL,
    incident_id TEXT,
    mission_type TEXT NOT NULL CHECK(mission_type IN ('land', 'water', 'urban', 'wilderness', 'cave', 'mountain')),
    subject_name TEXT NOT NULL,
    subject_description TEXT NOT NULL,
    last_known_location TEXT NOT NULL,
    location_lat REAL,
    location_lng REAL,
    search_area TEXT,
    weather TEXT DEFAULT '',
    terrain TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'planning' CHECK(status IN ('planning', 'active', 'suspended', 'completed', 'cancelled')),
    team_leader TEXT NOT NULL,
    teams_deployed TEXT DEFAULT '[]',
    resources TEXT DEFAULT '{}',
    timeline TEXT DEFAULT '[]',
    outcome TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TEXT,
    FOREIGN KEY (incident_id) REFERENCES incidents(id),
    FOREIGN KEY (team_leader) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS sar_equipment (
    id TEXT PRIMARY KEY,
    equipment_name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('rope', 'radio', 'medical', 'navigation', 'shelter', 'vehicle', 'other')),
    condition TEXT NOT NULL DEFAULT 'good' CHECK(condition IN ('good', 'fair', 'needs_maintenance', 'out_of_service')),
    last_inspection TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    location TEXT NOT NULL,
    assigned_to TEXT,
    notes TEXT DEFAULT '',
    FOREIGN KEY (assigned_to) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS sar_teams (
    id TEXT PRIMARY KEY,
    team_name TEXT NOT NULL,
    specialty TEXT NOT NULL,
    members TEXT DEFAULT '[]',
    certifications TEXT DEFAULT '[]',
    equipment_assigned TEXT DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'standby', 'deployed', 'inactive'))
);

-- Civil Defense Module
CREATE TABLE IF NOT EXISTS shelters (
    id TEXT PRIMARY KEY,
    shelter_name TEXT NOT NULL,
    location_address TEXT NOT NULL,
    location_lat REAL NOT NULL,
    location_lng REAL NOT NULL,
    capacity INTEGER NOT NULL,
    current_occupancy INTEGER DEFAULT 0,
    amenities TEXT DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'closed' CHECK(status IN ('closed', 'standby', 'open', 'full')),
    contact_person TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    supplies TEXT DEFAULT '{}',
    opened_at TEXT,
    closed_at TEXT
);

CREATE TABLE IF NOT EXISTS emergency_alerts (
    id TEXT PRIMARY KEY,
    alert_type TEXT NOT NULL CHECK(alert_type IN ('weather', 'disaster', 'evacuation', 'all_clear', 'test')),
    severity TEXT NOT NULL CHECK(severity IN ('extreme', 'severe', 'moderate', 'minor', 'info')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    affected_areas TEXT DEFAULT '[]',
    issued_by TEXT NOT NULL,
    issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'updated', 'cancelled', 'expired')),
    FOREIGN KEY (issued_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS civil_defense_resources (
    id TEXT PRIMARY KEY,
    resource_name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('personnel', 'equipment', 'supply', 'facility', 'vehicle')),
    quantity REAL NOT NULL,
    location TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'deployed', 'reserved', 'unavailable')),
    contact_info TEXT DEFAULT '',
    notes TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS disaster_plans (
    id TEXT PRIMARY KEY,
    plan_name TEXT NOT NULL,
    disaster_type TEXT NOT NULL,
    agencies_involved TEXT DEFAULT '[]',
    procedures TEXT DEFAULT '{}',
    resources_required TEXT DEFAULT '{}',
    evacuation_routes TEXT,
    shelters_designated TEXT DEFAULT '[]',
    last_reviewed TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'draft', 'archived'))
);

-- Inter-Agency Sharing
CREATE TABLE IF NOT EXISTS shared_incidents (
    id TEXT PRIMARY KEY,
    incident_id TEXT NOT NULL,
    sharing_agency_id TEXT NOT NULL,
    receiving_agency_id TEXT NOT NULL,
    share_level TEXT NOT NULL DEFAULT 'view_only' CHECK(share_level IN ('view_only', 'collaborate', 'full_control')),
    shared_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    shared_by TEXT NOT NULL,
    expires_at TEXT,
    notes TEXT DEFAULT '',
    FOREIGN KEY (incident_id) REFERENCES incidents(id),
    FOREIGN KEY (sharing_agency_id) REFERENCES agencies(id),
    FOREIGN KEY (receiving_agency_id) REFERENCES agencies(id),
    FOREIGN KEY (shared_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS agency_collaborations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    agencies TEXT DEFAULT '[]',
    incident_ids TEXT DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed', 'suspended')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by TEXT NOT NULL,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- Reporting
CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    report_type TEXT NOT NULL,
    title TEXT NOT NULL,
    generated_by TEXT NOT NULL,
    parameters TEXT DEFAULT '{}',
    data TEXT DEFAULT '{}',
    generated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    format TEXT NOT NULL CHECK(format IN ('pdf', 'csv', 'json')),
    file_path TEXT,
    FOREIGN KEY (generated_by) REFERENCES users(id)
);

-- Audit Log
CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    old_values TEXT,
    new_values TEXT,
    ip_address TEXT,
    timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Sync Engine
CREATE TABLE IF NOT EXISTS sync_logs (
    id TEXT PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    operation TEXT NOT NULL CHECK(operation IN ('create', 'update', 'delete')),
    local_timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_timestamp TEXT,
    sync_status TEXT NOT NULL DEFAULT 'pending' CHECK(sync_status IN ('pending', 'synced', 'conflict', 'failed')),
    conflict_resolution TEXT,
    error_message TEXT
);

CREATE TABLE IF NOT EXISTS sync_config (
    id TEXT PRIMARY KEY,
    sync_enabled INTEGER NOT NULL DEFAULT 0,
    sync_mode TEXT NOT NULL DEFAULT 'manual' CHECK(sync_mode IN ('realtime', 'scheduled', 'manual')),
    sync_interval INTEGER,
    last_sync TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    backend_type TEXT CHECK(backend_type IN ('supabase', 'digitalocean', 'railway', 'custom')),
    backend_url TEXT,
    backend_key TEXT
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_calls_status ON calls(status);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status);
CREATE INDEX IF NOT EXISTS idx_incidents_type ON incidents(type);
CREATE INDEX IF NOT EXISTS idx_units_status ON units(status);
CREATE INDEX IF NOT EXISTS idx_users_agency ON users(agency_id);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_sync_logs_status ON sync_logs(sync_status);

-- Insert default admin agency
INSERT OR IGNORE INTO agencies (id, name, type, address, phone, email, jurisdiction, settings)
VALUES ('default-agency', 'Main Emergency Services', 'multi', '123 Main St', '555-0100', 'admin@emergency.local', 'City Wide', '{}');

-- Insert default admin user (password: admin123 - should be changed!)
INSERT OR IGNORE INTO users (id, username, email, password_hash, first_name, last_name, role, agency_id, status)
VALUES ('admin', 'admin', 'admin@emergency.local', '$2a$10$rKqVQJ3L5xH5xH5xH5xH5.xH5xH5xH5xH5xH5xH5xH5xH5xH5xH5x', 'System', 'Administrator', 'admin', 'default-agency', 'active');

-- Insert default permissions
INSERT OR IGNORE INTO permissions (id, role, module, can_read, can_write, can_delete, can_admin) VALUES
('perm-admin-all', 'admin', 'all', 1, 1, 1, 1),
('perm-dispatcher-calls', 'dispatcher', 'calls', 1, 1, 0, 0),
('perm-dispatcher-incidents', 'dispatcher', 'incidents', 1, 1, 0, 0),
('perm-dispatcher-units', 'dispatcher', 'units', 1, 1, 0, 0),
('perm-officer-police', 'officer', 'police', 1, 1, 0, 0),
('perm-firefighter-fire', 'firefighter', 'fire', 1, 1, 0, 0),
('perm-medic-ems', 'medic', 'ems', 1, 1, 0, 0),
('perm-sar-sar', 'sar_member', 'sar', 1, 1, 0, 0),
('perm-civildef-civildef', 'civil_defense', 'civil_defense', 1, 1, 0, 0);

-- Insert default sync config
INSERT OR IGNORE INTO sync_config (id, sync_enabled, sync_mode)
VALUES ('default-sync', 0, 'manual');
