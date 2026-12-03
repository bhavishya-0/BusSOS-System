import { PrismaClient, Role, IncidentCategory, IncidentSeverity, IncidentStatus, BusStatus, GpsStatus, SyncState } from "@prisma/client";
import crypto from "node:crypto";
import { ROLE_PERMISSIONS } from "../packages/shared/dist/index.js";

const prisma = new PrismaClient();

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

async function main() {
  console.log("Seeding BusSOS PostgreSQL database...");

  const demoPassword =
    process.env.DEMO_USER_PASSWORD ||
    crypto.randomBytes(16).toString("hex"); // Demo accounts also support one-click /api/auth/demo-login when DEMO_MODE is enabled

  // 1. Organization
  const org = await prisma.organization.upsert({
    where: { code: "MTA-CENTRAL" },
    update: {},
    create: {
      name: "MetroTransit Safety Authority",
      code: "MTA-CENTRAL",
      region: "Bay Metro Corridor",
      contactInfo: "ops-dispatch@metrotransit.demo",
      isActive: true,
    },
  });

  // 2. Role Configs
  const roleMeta: Record<Role, { displayName: string; description: string }> = {
    PASSENGER: {
      displayName: "Passenger",
      description: "Commuters using mobile SOS, offline reporting, and journey safety tracking.",
    },
    DRIVER: {
      displayName: "Bus Driver",
      description: "Vehicle operators managing bus status, route alerts, and control room comms.",
    },
    OPERATOR: {
      displayName: "Control Room Operator",
      description: "Command center staff monitoring live incidents, dispatching, and resolving emergencies.",
    },
    ADMIN: {
      displayName: "System Administrator",
      description: "Platform administrators managing fleet, routes, roles, audit logs, and configuration.",
    },
  };

  for (const role of Object.keys(roleMeta) as Role[]) {
    await prisma.roleConfig.upsert({
      where: { role },
      update: {
        displayName: roleMeta[role].displayName,
        description: roleMeta[role].description,
        permissions: ROLE_PERMISSIONS[role] as unknown as string[],
      },
      create: {
        role,
        displayName: roleMeta[role].displayName,
        description: roleMeta[role].description,
        permissions: ROLE_PERMISSIONS[role] as unknown as string[],
      },
    });
  }

  // 3. Demo Users
  const passenger = await prisma.user.upsert({
    where: { email: "passenger@bussos.demo" },
    update: { name: "Maya Lin", role: "PASSENGER", isDemo: true, isActive: true },
    create: {
      email: "passenger@bussos.demo",
      name: "Maya Lin",
      phone: "+1-415-555-0142",
      passwordHash: hashPasswordScrypt(demoPassword),
      role: "PASSENGER",
      isDemo: true,
      organizationId: org.id,
      passengerProfile: {
        create: {
          shareLocationByDefault: true,
          allowAnonymousReports: true,
          notificationEmail: true,
          notificationBrowser: true,
          notificationSms: false,
        },
      },
    },
  });

  const driver = await prisma.user.upsert({
    where: { email: "driver@bussos.demo" },
    update: { name: "Marcus Vance", role: "DRIVER", isDemo: true, isActive: true },
    create: {
      email: "driver@bussos.demo",
      name: "Marcus Vance",
      phone: "+1-415-555-0188",
      passwordHash: hashPasswordScrypt(demoPassword),
      role: "DRIVER",
      isDemo: true,
      organizationId: org.id,
      driverProfile: {
        create: {
          licenseNumber: "CDL-CA-90421",
          badgeCode: "DRV-402",
          yearsService: 8,
          shiftStatus: "ON_DUTY",
        },
      },
    },
  });

  const driver2 = await prisma.user.upsert({
    where: { email: "driver2@bussos.demo" },
    update: { name: "Elena Rostova", role: "DRIVER", isDemo: true, isActive: true },
    create: {
      email: "driver2@bussos.demo",
      name: "Elena Rostova",
      phone: "+1-415-555-0194",
      passwordHash: hashPasswordScrypt(demoPassword),
      role: "DRIVER",
      isDemo: true,
      organizationId: org.id,
      driverProfile: {
        create: {
          licenseNumber: "CDL-CA-88310",
          badgeCode: "DRV-419",
          yearsService: 5,
          shiftStatus: "ON_DUTY",
        },
      },
    },
  });

  const operator = await prisma.user.upsert({
    where: { email: "operator@bussos.demo" },
    update: { name: "Cmdr. Aris Thorne", role: "OPERATOR", isDemo: true, isActive: true },
    create: {
      email: "operator@bussos.demo",
      name: "Cmdr. Aris Thorne",
      phone: "+1-415-555-0101",
      passwordHash: hashPasswordScrypt(demoPassword),
      role: "OPERATOR",
      isDemo: true,
      organizationId: org.id,
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: "admin@bussos.demo" },
    update: { name: "Sora Takahashi", role: "ADMIN", isDemo: true, isActive: true },
    create: {
      email: "admin@bussos.demo",
      name: "Sora Takahashi",
      phone: "+1-415-555-0100",
      passwordHash: hashPasswordScrypt(demoPassword),
      role: "ADMIN",
      isDemo: true,
      organizationId: org.id,
    },
  });

  // 4. Emergency Contacts for Demo Passenger
  const existingContacts = await prisma.emergencyContact.count({ where: { userId: passenger.id } });
  if (existingContacts === 0) {
    await prisma.emergencyContact.createMany({
      data: [
        { userId: passenger.id, name: "David Lin", relationship: "Brother", phone: "+1-415-555-0166", notifyOnSos: true },
        { userId: passenger.id, name: "Clara Chen", relationship: "Partner", phone: "+1-415-555-0173", notifyOnSos: true },
      ],
    });
  }

  // 5. Routes & Stops
  const routeDefs = [
    {
      routeNumber: "R-104",
      name: "Downtown Express Corridor",
      origin: "Civic Transit Hub",
      destination: "Harbor Terminal",
      coordinates: [
        { lat: 37.7793, lng: -122.4193 },
        { lat: 37.7845, lng: -122.4089 },
        { lat: 37.7897, lng: -122.4014 },
        { lat: 37.7955, lng: -122.3937 },
        { lat: 37.8044, lng: -122.4078 },
      ],
      stops: [
        { name: "Civic Transit Hub", sequence: 1, latitude: 37.7793, longitude: -122.4193, deadZoneRisk: "LOW" },
        { name: "Market & 5th Plaza", sequence: 2, latitude: 37.7845, longitude: -122.4089, deadZoneRisk: "LOW" },
        { name: "Union Tunnel Approach", sequence: 3, latitude: 37.7897, longitude: -122.4014, deadZoneRisk: "HIGH" },
        { name: "Embarcadero Pier", sequence: 4, latitude: 37.7955, longitude: -122.3937, deadZoneRisk: "MODERATE" },
        { name: "Harbor Terminal", sequence: 5, latitude: 37.8044, longitude: -122.4078, deadZoneRisk: "LOW" },
      ],
    },
    {
      routeNumber: "R-208",
      name: "Cross-Valley Night Line",
      origin: "Mission Gate",
      destination: "Westridge Depot",
      coordinates: [
        { lat: 37.7599, lng: -122.4148 },
        { lat: 37.7648, lng: -122.4321 },
        { lat: 37.7691, lng: -122.4485 },
        { lat: 37.7726, lng: -122.4662 },
      ],
      stops: [
        { name: "Mission Gate", sequence: 1, latitude: 37.7599, longitude: -122.4148, deadZoneRisk: "LOW" },
        { name: "Twin Peaks Underpass", sequence: 2, latitude: 37.7648, longitude: -122.4321, deadZoneRisk: "HIGH" },
        { name: "Sunset Ridge", sequence: 3, latitude: 37.7691, longitude: -122.4485, deadZoneRisk: "MODERATE" },
        { name: "Westridge Depot", sequence: 4, latitude: 37.7726, longitude: -122.4662, deadZoneRisk: "LOW" },
      ],
    },
    {
      routeNumber: "R-315",
      name: "University & Medical Loop",
      origin: "Central General Hospital",
      destination: "NorthTech Campus",
      coordinates: [
        { lat: 37.7555, lng: -122.4045 },
        { lat: 37.7634, lng: -122.3982 },
        { lat: 37.7712, lng: -122.3911 },
        { lat: 37.7819, lng: -122.3974 },
      ],
      stops: [
        { name: "Central General Hospital", sequence: 1, latitude: 37.7555, longitude: -122.4045, deadZoneRisk: "LOW" },
        { name: "Potrero Hill Overpass", sequence: 2, latitude: 37.7634, longitude: -122.3982, deadZoneRisk: "MODERATE" },
        { name: "Bayfront Tech Park", sequence: 3, latitude: 37.7712, longitude: -122.3911, deadZoneRisk: "LOW" },
        { name: "NorthTech Campus", sequence: 4, latitude: 37.7819, longitude: -122.3974, deadZoneRisk: "LOW" },
      ],
    },
  ];

  const routes: Record<string, string> = {};
  for (const r of routeDefs) {
    const route = await prisma.route.upsert({
      where: { routeNumber: r.routeNumber },
      update: { name: r.name, origin: r.origin, destination: r.destination, coordinates: r.coordinates, isDemoData: true },
      create: {
        routeNumber: r.routeNumber,
        name: r.name,
        origin: r.origin,
        destination: r.destination,
        coordinates: r.coordinates,
        isActive: true,
        isDemoData: true,
        organizationId: org.id,
      },
    });
    routes[r.routeNumber] = route.id;

    for (const s of r.stops) {
      await prisma.routeStop.upsert({
        where: { routeId_sequence: { routeId: route.id, sequence: s.sequence } },
        update: { name: s.name, latitude: s.latitude, longitude: s.longitude, deadZoneRisk: s.deadZoneRisk },
        create: { routeId: route.id, ...s },
      });
    }
  }

  // 6. Buses
  const busDefs: Array<{
    busNumber: string;
    registrationNumber: string;
    status: BusStatus;
    gpsStatus: GpsStatus;
    latitude: number;
    longitude: number;
    speedKmh: number;
    routeNum: string;
  }> = [
    { busNumber: "BUS-402", registrationNumber: "CA-MT-4021", status: "ON_ROUTE", gpsStatus: "LOCKED", latitude: 37.7868, longitude: -122.4052, speedKmh: 38, routeNum: "R-104" },
    { busNumber: "BUS-419", registrationNumber: "CA-MT-4198", status: "EMERGENCY", gpsStatus: "LOCKED", latitude: 37.7648, longitude: -122.4321, speedKmh: 0, routeNum: "R-208" },
    { busNumber: "BUS-118", registrationNumber: "CA-MT-1184", status: "DELAYED", gpsStatus: "DEGRADED", latitude: 37.7897, longitude: -122.4014, speedKmh: 12, routeNum: "R-104" },
    { busNumber: "BUS-205", registrationNumber: "CA-MT-2057", status: "ON_ROUTE", gpsStatus: "LOCKED", latitude: 37.7634, longitude: -122.3982, speedKmh: 41, routeNum: "R-315" },
    { busNumber: "BUS-331", registrationNumber: "CA-MT-3312", status: "BREAKDOWN", gpsStatus: "LOCKED", latitude: 37.7691, longitude: -122.4485, speedKmh: 0, routeNum: "R-208" },
    { busNumber: "BUS-510", registrationNumber: "CA-MT-5109", status: "ACTIVE", gpsStatus: "LOCKED", latitude: 37.7712, longitude: -122.3911, speedKmh: 29, routeNum: "R-315" },
  ];

  const buses: Record<string, string> = {};
  for (const b of busDefs) {
    const bus = await prisma.bus.upsert({
      where: { busNumber: b.busNumber },
      update: {
        status: b.status,
        gpsStatus: b.gpsStatus,
        latitude: b.latitude,
        longitude: b.longitude,
        speedKmh: b.speedKmh,
        routeId: routes[b.routeNum],
        isDemoData: true,
      },
      create: {
        busNumber: b.busNumber,
        registrationNumber: b.registrationNumber,
        status: b.status,
        gpsStatus: b.gpsStatus,
        latitude: b.latitude,
        longitude: b.longitude,
        speedKmh: b.speedKmh,
        routeId: routes[b.routeNum],
        organizationId: org.id,
        isDemoData: true,
      },
    });
    buses[b.busNumber] = bus.id;
  }

  // Assign demo drivers
  const dp1 = await prisma.driverProfile.findUnique({ where: { userId: driver.id } });
  const dp2 = await prisma.driverProfile.findUnique({ where: { userId: driver2.id } });
  if (dp1) {
    const existing = await prisma.busAssignment.findFirst({ where: { driverId: dp1.id, isActive: true } });
    if (!existing) {
      await prisma.busAssignment.create({ data: { busId: buses["BUS-402"], driverId: dp1.id, shiftName: "EVENING_EXPRESS" } });
    }
  }
  if (dp2) {
    const existing = await prisma.busAssignment.findFirst({ where: { driverId: dp2.id, isActive: true } });
    if (!existing) {
      await prisma.busAssignment.create({ data: { busId: buses["BUS-419"], driverId: dp2.id, shiftName: "NIGHT_CORRIDOR" } });
    }
  }

  // Update passenger preferred bus/route
  await prisma.passengerProfile.updateMany({
    where: { userId: passenger.id },
    data: { preferredBusId: buses["BUS-402"], preferredRouteId: routes["R-104"] },
  });

  // 7. Seed Incidents (with realistic timelines, offline sync metadata & analytics spread)
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000);

  const incidentSeeds: Array<{
    code: string;
    idempotencyKey: string;
    category: IncidentCategory;
    severity: IncidentSeverity;
    status: IncidentStatus;
    description: string;
    busNum: string;
    routeNum: string;
    lat: number;
    lng: number;
    locationLabel: string;
    isSos: boolean;
    capturedOffline: boolean;
    createdMinsAgo: number;
    ackMinsAgo?: number;
    resMinsAgo?: number;
    responseTimeSec?: number;
    resolutionTimeSec?: number;
  }> = [
    {
      code: "SOS-2094",
      idempotencyKey: "seed-sos-2094",
      category: "MEDICAL",
      severity: "CRITICAL",
      status: "RESPONDING",
      description: "Passenger collapsed near rear exit inside Twin Peaks Underpass. Offline capture synced on exit.",
      busNum: "BUS-419",
      routeNum: "R-208",
      lat: 37.7648,
      lng: -122.4321,
      locationLabel: "Twin Peaks Underpass (Dead-Zone Corridor)",
      isSos: true,
      capturedOffline: true,
      createdMinsAgo: 14,
      ackMinsAgo: 11,
      responseTimeSec: 180,
    },
    {
      code: "SOS-2093",
      idempotencyKey: "seed-sos-2093",
      category: "FIRE_SMOKE",
      severity: "CRITICAL",
      status: "SUBMITTED",
      description: "Electrical burning smell and light smoke reported near rear HVAC panel.",
      busNum: "BUS-118",
      routeNum: "R-104",
      lat: 37.7897,
      lng: -122.4014,
      locationLabel: "Union Tunnel Approach",
      isSos: true,
      capturedOffline: false,
      createdMinsAgo: 4,
    },
    {
      code: "INC-2092",
      idempotencyKey: "seed-inc-2092",
      category: "HARASSMENT",
      severity: "HIGH",
      status: "ACKNOWLEDGED",
      description: "Verbal threats directed at commuters on lower deck. Driver notified via silent alert.",
      busNum: "BUS-402",
      routeNum: "R-104",
      lat: 37.7845,
      lng: -122.4089,
      locationLabel: "Market & 5th Plaza",
      isSos: true,
      capturedOffline: false,
      createdMinsAgo: 28,
      ackMinsAgo: 26,
      responseTimeSec: 120,
    },
    {
      code: "INC-2091",
      idempotencyKey: "seed-inc-2091",
      category: "BREAKDOWN",
      severity: "MEDIUM",
      status: "ASSIGNED",
      description: "Hydraulic door fault preventing departure from Sunset Ridge bay.",
      busNum: "BUS-331",
      routeNum: "R-208",
      lat: 37.7691,
      lng: -122.4485,
      locationLabel: "Sunset Ridge Stop",
      isSos: false,
      capturedOffline: true,
      createdMinsAgo: 52,
      ackMinsAgo: 48,
      responseTimeSec: 240,
    },
    {
      code: "INC-2090",
      idempotencyKey: "seed-inc-2090",
      category: "THEFT",
      severity: "HIGH",
      status: "RESOLVED",
      description: "Attempted bag snatching at Embarcadero Pier. Transit patrol met bus at Harbor Terminal.",
      busNum: "BUS-402",
      routeNum: "R-104",
      lat: 37.7955,
      lng: -122.3937,
      locationLabel: "Embarcadero Pier",
      isSos: false,
      capturedOffline: false,
      createdMinsAgo: 135,
      ackMinsAgo: 133,
      resMinsAgo: 112,
      responseTimeSec: 115,
      resolutionTimeSec: 1380,
    },
    {
      code: "INC-2089",
      idempotencyKey: "seed-inc-2089",
      category: "ACCIDENT",
      severity: "CRITICAL",
      status: "RESOLVED",
      description: "Minor side-mirror collision with delivery van; zero injuries reported, clearance verified.",
      busNum: "BUS-205",
      routeNum: "R-315",
      lat: 37.7634,
      lng: -122.3982,
      locationLabel: "Potrero Hill Overpass",
      isSos: true,
      capturedOffline: true,
      createdMinsAgo: 240,
      ackMinsAgo: 238,
      resMinsAgo: 215,
      responseTimeSec: 95,
      resolutionTimeSec: 1500,
    },
    {
      code: "INC-2088",
      idempotencyKey: "seed-inc-2088",
      category: "SECURITY_THREAT",
      severity: "HIGH",
      status: "CLOSED",
      description: "Unattended suspicious parcel cleared by transit security sweep.",
      busNum: "BUS-510",
      routeNum: "R-315",
      lat: 37.7712,
      lng: -122.3911,
      locationLabel: "Bayfront Tech Park",
      isSos: false,
      capturedOffline: false,
      createdMinsAgo: 420,
      ackMinsAgo: 418,
      resMinsAgo: 392,
      responseTimeSec: 108,
      resolutionTimeSec: 1680,
    },
  ];

  for (const item of incidentSeeds) {
    const existing = await prisma.incident.findUnique({ where: { idempotencyKey: item.idempotencyKey } });
    if (!existing) {
      const created = await prisma.incident.create({
        data: {
          code: item.code,
          idempotencyKey: item.idempotencyKey,
          reporterId: passenger.id,
          busId: buses[item.busNum],
          routeId: routes[item.routeNum],
          category: item.category,
          severity: item.severity,
          status: item.status,
          description: item.description,
          latitude: item.lat,
          longitude: item.lng,
          locationAccuracy: 14.5,
          locationLabel: item.locationLabel,
          isSos: item.isSos,
          capturedOffline: item.capturedOffline,
          isDemoData: true,
          clientCreatedAt: minsAgo(item.createdMinsAgo),
          syncedAt: minsAgo(item.capturedOffline ? item.createdMinsAgo - 1 : item.createdMinsAgo),
          acknowledgedAt: item.ackMinsAgo ? minsAgo(item.ackMinsAgo) : null,
          resolvedAt: item.resMinsAgo ? minsAgo(item.resMinsAgo) : null,
          responseTimeSec: item.responseTimeSec ?? null,
          resolutionTimeSec: item.resolutionTimeSec ?? null,
          createdAt: minsAgo(item.createdMinsAgo),
        },
      });

      await prisma.incidentTimeline.createMany({
        data: [
          {
            incidentId: created.id,
            actorId: passenger.id,
            actorLabel: "Passenger (Maya Lin)",
            eventType: item.capturedOffline ? "OFFLINE_CAPTURED_AND_SYNCED" : "INCIDENT_SUBMITTED",
            toStatus: "SUBMITTED",
            message: item.capturedOffline
              ? "Incident captured offline in IndexedDB queue and synchronized automatically upon signal recovery."
              : "Emergency report transmitted to BusSOS Command Center.",
            createdAt: minsAgo(item.createdMinsAgo),
          },
          ...(item.ackMinsAgo
            ? [
                {
                  incidentId: created.id,
                  actorId: operator.id,
                  actorLabel: "Cmdr. Aris Thorne",
                  eventType: "ACKNOWLEDGED",
                  fromStatus: "SUBMITTED" as IncidentStatus,
                  toStatus: "ACKNOWLEDGED" as IncidentStatus,
                  message: "Control Room acknowledged alert and verified live bus telemetry.",
                  createdAt: minsAgo(item.ackMinsAgo),
                },
              ]
            : []),
          ...(item.status === "RESPONDING" || item.status === "ASSIGNED" || item.status === "RESOLVED" || item.status === "CLOSED"
            ? [
                {
                  incidentId: created.id,
                  actorId: operator.id,
                  actorLabel: "Cmdr. Aris Thorne",
                  eventType: "ASSIGNED",
                  fromStatus: "ACKNOWLEDGED" as IncidentStatus,
                  toStatus: item.status === "ASSIGNED" ? ("ASSIGNED" as IncidentStatus) : ("RESPONDING" as IncidentStatus),
                  message: "Dispatched Metro Rapid Safety Unit Bravo-2 to intercept corridor.",
                  createdAt: minsAgo((item.ackMinsAgo ?? item.createdMinsAgo) - 1),
                },
              ]
            : []),
          ...(item.resMinsAgo
            ? [
                {
                  incidentId: created.id,
                  actorId: operator.id,
                  actorLabel: "Cmdr. Aris Thorne",
                  eventType: "RESOLVED",
                  fromStatus: "RESPONDING" as IncidentStatus,
                  toStatus: item.status,
                  message: "Response unit confirmed scene secure and passengers safe.",
                  createdAt: minsAgo(item.resMinsAgo),
                },
              ]
            : []),
        ],
      });

      if (item.status === "ASSIGNED" || item.status === "RESPONDING" || item.status === "RESOLVED") {
        await prisma.incidentAssignment.create({
          data: {
            incidentId: created.id,
            operatorId: operator.id,
            responseUnit: "Rapid Safety Unit Bravo-2",
            notes: "Coordinating directly with onboard driver and corridor patrol.",
            isActive: item.status !== "RESOLVED",
          },
        });
      }

      if (item.capturedOffline) {
        await prisma.offlineSyncRecord.create({
          data: {
            userId: passenger.id,
            incidentId: created.id,
            localId: `local-${item.code.toLowerCase()}`,
            idempotencyKey: item.idempotencyKey,
            state: "ACKNOWLEDGED" as SyncState,
            retryCount: 1,
            latencyMs: 312,
            networkMode: "RESTORED",
          },
        });
      }
    }
  }

  // 8. Notifications
  const notifCount = await prisma.notification.count({ where: { userId: operator.id } });
  if (notifCount === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: operator.id,
          title: "CRITICAL SOS: Fire / Smoke on BUS-118",
          body: "Live SOS submitted from Union Tunnel Approach (R-104). Pending acknowledgement.",
          severity: "CRITICAL",
          channel: "IN_APP",
        },
        {
          userId: operator.id,
          title: "Offline SOS Synchronized: SOS-2094",
          body: "Dead-zone medical alert captured offline on BUS-419 synced successfully after 1 retry.",
          severity: "CRITICAL",
          channel: "IN_APP",
        },
        {
          userId: passenger.id,
          title: "SOS-2094 Acknowledged by Control Room",
          body: "Cmdr. Aris Thorne dispatched Rapid Safety Unit Bravo-2 to Twin Peaks Underpass.",
          severity: "HIGH",
          channel: "IN_APP",
        },
      ],
    });
  }

  // 9. Audit Logs & System Settings
  const auditCount = await prisma.auditLog.count();
  if (auditCount === 0) {
    await prisma.auditLog.createMany({
      data: [
        {
          actorId: admin.id,
          actorEmail: admin.email,
          actorRole: "ADMIN",
          action: "SYSTEM_SEED_INITIALIZED",
          resource: "SystemSetting",
          metadata: { demoMode: true, organization: org.code },
        },
        {
          actorId: operator.id,
          actorEmail: operator.email,
          actorRole: "OPERATOR",
          action: "INCIDENT_ACKNOWLEDGED",
          resource: "Incident",
          resourceId: "SOS-2094",
          metadata: { responseUnit: "Rapid Safety Unit Bravo-2" },
        },
      ],
    });
  }

  const defaultSettings = [
    { key: "sos_countdown_seconds", value: "3", description: "Accidental SOS cancellation window in seconds" },
    { key: "offline_max_retries", value: "5", description: "Maximum exponential backoff retries for offline sync" },
    { key: "critical_escalation_sla_sec", value: "180", description: "Seconds before unacknowledged critical SOS escalates" },
    { key: "demo_mode_banner", value: "true", description: "Display clear simulated/demo data indicator badges" },
  ];
  for (const s of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  console.log("BusSOS database seed complete.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
