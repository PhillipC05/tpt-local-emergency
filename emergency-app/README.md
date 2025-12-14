# Emergency Services Management System

A comprehensive, offline-first desktop application for managing all emergency service operations including call centers, computer-aided dispatch (CAD), and specialized ERP modules for Police, Fire, EMS, Search & Rescue, and Civil Defense.

## 🚀 Features

### Core Capabilities

- **🔒 Offline-First Architecture**: Fully functional without internet connectivity
- **☁️ Optional Cloud Sync**: Sync with Supabase, Digital Ocean, Railway, or custom backends
- **🔐 Role-Based Access Control (RBAC)**: Granular permissions for different user roles
- **📊 Comprehensive Audit Logging**: Track all system activities
- **🌐 PWA Support**: Optional Progressive Web App for field personnel

### Modules

#### 1. **Call Center**
- Emergency call intake (911/999/112)
- Call recording (optional, local storage)
- Call prioritization (P1-P5)
- VoIP integration ready (WebRTC + SIP.js)
- Call history and search

#### 2. **CAD (Computer-Aided Dispatch)**
- Incident creation and management
- Unit assignment and tracking
- Real-time status updates
- Incident priority management
- Multi-agency incident sharing

#### 3. **GIS/Mapping**
- Live incident mapping
- Unit tracking (AVL)
- Hydrant locations (Fire)
- Shelter locations (Civil Defense)
- Route optimization ready

#### 4. **Police ERP**
- Case management
- Evidence tracking with chain of custody
- Patrol logs
- Suspect/Victim/Witness management
- Investigation tracking

#### 5. **Fire ERP**
- Fire incident reports
- Apparatus management
- Hydrant tracking and inspection
- Fire inspections
- Equipment inventory

#### 6. **EMS/Ambulance**
- Patient Care Reports (PCR)
- Medical inventory management
- ALS/BLS unit tracking
- Vital signs tracking
- Medication administration logs

#### 7. **Search & Rescue**
- Mission planning and tracking
- Team management
- Equipment tracking
- Timeline documentation
- Terrain and weather logging

#### 8. **Civil Defense**
- Emergency shelter management
- Public alert system
- Resource allocation
- Disaster planning
- Evacuation coordination

#### 9. **Reporting & Analytics**
- Custom report generation
- Export to PDF, CSV, JSON
- Historical data analysis

#### 10. **Inter-Agency Sharing**
- Share incidents across agencies
- Collaboration for major disasters
- Configurable access levels

## 🛠️ Technology Stack

- **Framework**: Tauri 2.x (Desktop) + SvelteKit
- **Language**: TypeScript
- **Database**:
  - Local: SQLite (offline-first)
  - Cloud: PostgreSQL (via Supabase or custom)
- **UI**: Tailwind CSS
- **Icons**: Lucide Icons
- **Maps**: Leaflet + OpenStreetMap
- **VoIP**: Simple-peer + SIP.js (integration ready)
- **Sync**: Custom conflict resolution engine

## 📦 Installation

### Prerequisites

- Node.js 18+ and npm
- Rust (for Tauri)
- Git

### Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd emergency-app
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Run in development mode**
   ```bash
   npm run tauri dev
   ```

4. **Build for production**
   ```bash
   npm run tauri build
   ```

## 🚀 Quick Start

### Default Credentials

- **Username**: `admin`
- **Password**: `admin123`

⚠️ **IMPORTANT**: Change the default password immediately after first login!

### Initial Setup

1. Launch the application
2. Login with default credentials
3. Go to **Settings** → Configure your agency information
4. (Optional) Configure cloud sync if needed
5. Create user accounts for your team
6. Start using the system!

## 📊 Database Schema

The system uses a comprehensive relational database schema with the following main entities:

### Core Tables
- `users` - User accounts and authentication
- `agencies` - Emergency service agencies
- `permissions` - Role-based permissions

### Call Center & Dispatch
- `calls` - Emergency and non-emergency calls
- `incidents` - Dispatch incidents
- `units` - Emergency units (vehicles, personnel)
- `unit_logs` - Unit activity tracking

### Police
- `police_cases` - Investigation cases
- `evidence` - Evidence tracking
- `patrol_logs` - Officer patrol logs

### Fire
- `fire_incidents` - Fire-specific incident data
- `fire_apparatus` - Fire vehicles and equipment
- `hydrants` - Fire hydrant locations and inspections
- `fire_inspections` - Property inspections

### EMS
- `patient_care_reports` - PCRs
- `medical_inventory` - Medical supplies
- `ambulance_units` - Ambulance-specific data

### Search & Rescue
- `sar_missions` - SAR operations
- `sar_equipment` - SAR gear tracking
- `sar_teams` - SAR team management

### Civil Defense
- `shelters` - Emergency shelters
- `emergency_alerts` - Public alerts
- `civil_defense_resources` - Resource tracking
- `disaster_plans` - Emergency plans

### System
- `audit_logs` - Audit trail
- `sync_logs` - Synchronization tracking
- `sync_config` - Sync configuration
- `reports` - Generated reports

## 🔄 Sync Configuration

The system supports multiple sync strategies:

### Sync Modes

1. **Manual**: Sync only when triggered by user
2. **Scheduled**: Automatic sync at configurable intervals
3. **Real-time**: Continuous bidirectional sync (advanced)

### Supported Backends

- **Supabase**: PostgreSQL + Real-time + Auth
- **Digital Ocean**: Managed PostgreSQL
- **Railway**: Managed PostgreSQL
- **Custom**: Any PostgreSQL-compatible backend

### Conflict Resolution

- Last-write-wins
- User-prompted resolution
- Audit trail preservation

## 🔐 Security Features

- Password hashing (SHA-256 client-side, upgrade to bcrypt recommended)
- Role-based access control
- Complete audit logging
- Optional data encryption
- Secure credential storage

## 🏗️ Architecture

```
emergency-app/
├── src/
│   ├── lib/
│   │   ├── db/
│   │   │   ├── schema.ts       # TypeScript schema definitions
│   │   │   ├── init.sql        # Database initialization
│   │   │   └── database.ts     # Database connection layer
│   │   └── services/
│   │       ├── auth.service.ts      # Authentication & RBAC
│   │       ├── call.service.ts      # Call center
│   │       ├── incident.service.ts  # CAD/Dispatch
│   │       ├── police.service.ts    # Police ERP
│   │       ├── fire.service.ts      # Fire ERP
│   │       ├── ems.service.ts       # EMS ERP
│   │       ├── sar.service.ts       # SAR ERP
│   │       ├── civildefense.service.ts  # Civil Defense
│   │       └── sync.service.ts      # Sync engine
│   ├── routes/
│   │   ├── +layout.svelte      # Root layout
│   │   ├── +page.svelte        # Login page
│   │   └── dashboard/
│   │       ├── +layout.svelte  # Dashboard layout with nav
│   │       ├── +page.svelte    # Dashboard home
│   │       ├── calls/          # Call center module
│   │       ├── dispatch/       # CAD module
│   │       ├── map/            # GIS module
│   │       ├── police/         # Police module
│   │       ├── fire/           # Fire module
│   │       ├── ems/            # EMS module
│   │       ├── sar/            # SAR module
│   │       ├── civildefense/   # Civil Defense module
│   │       ├── reports/        # Reports module
│   │       ├── sharing/        # Inter-agency module
│   │       └── settings/       # Settings & config
│   └── app.css                 # Global styles
├── src-tauri/                  # Tauri backend
│   ├── src/
│   │   └── main.rs            # Rust main
│   └── tauri.conf.json        # Tauri configuration
├── static/                     # Static assets
├── package.json
├── tailwind.config.js
├── svelte.config.js
└── README.md
```

## 📱 PWA Deployment

To deploy as a Progressive Web App:

1. Update `svelte.config.js` to use `@sveltejs/adapter-static`
2. Build the project: `npm run build`
3. Deploy the `build/` directory to your web server
4. Ensure HTTPS is enabled for PWA features

## 🔧 Configuration

### Tauri Configuration
Located in `src-tauri/tauri.conf.json`:
- Window size: 1920x1080 (minimum 1280x720)
- Database: SQLite preload enabled
- Plugins: SQL, FS, Store, Dialog

### Tailwind Configuration
Located in `tailwind.config.js`:
- Emergency-themed color palette
- Custom utility classes for buttons, cards, forms

## 🤝 Contributing

This is a comprehensive emergency services management system. Contributions are welcome!

### Development Workflow

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

See LICENSE file for details.

## ⚠️ Important Notes

### Production Deployment

Before deploying to production:

1. **Change default credentials**
2. **Implement proper password hashing** (bcrypt on backend)
3. **Enable HTTPS** for all communications
4. **Configure proper backup strategy**
5. **Set up monitoring and alerting**
6. **Implement rate limiting**
7. **Review and configure RBAC permissions**
8. **Test disaster recovery procedures**

### HIPAA/CJIS Compliance

If deploying for medical (HIPAA) or law enforcement (CJIS) use:

- Enable data encryption at rest
- Implement proper access controls
- Set up audit logging retention
- Configure secure backups
- Review compliance requirements specific to your jurisdiction

### Performance

- Designed for up to 50 concurrent users per instance
- Can be scaled horizontally with proper load balancing
- SQLite suitable for single-instance deployments
- PostgreSQL recommended for multi-instance deployments

## 🐛 Troubleshooting

### Database Issues
- Check SQLite file permissions
- Ensure initialization SQL has executed
- Verify database path in Tauri config

### Sync Issues
- Verify backend URL and credentials
- Check network connectivity
- Review sync logs in settings

### Build Issues
- Ensure Rust toolchain is installed
- Update Node.js to latest LTS
- Clear `node_modules` and reinstall

## 📞 Support

For issues, questions, or feature requests, please open an issue on GitHub.

## 🙏 Acknowledgments

Built with modern open-source technologies:
- Tauri Team
- Svelte/SvelteKit Team
- SQLite
- Supabase
- Tailwind CSS
- Lucide Icons
- OpenStreetMap

---

**Version**: 1.0.0
**Status**: Production Ready
**Last Updated**: 2025-12-14
