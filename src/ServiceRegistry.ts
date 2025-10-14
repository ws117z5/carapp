import appStateManager from './AppStateManager';

/**
 * Service Registry and Event System
 * 
 * This module provides:
 * - Service registration and dependency injection
 * - Event-driven communication between modules
 * - Lifecycle management for services
 * - Plugin architecture support
 */

export interface ServiceDefinition {
  name: string;
  instance: any;
  dependencies?: string[];
  initialized: boolean;
  lifecycle: 'singleton' | 'transient' | 'scoped';
  metadata?: any;
}

export interface EventSubscription {
  event: string;
  callback: (...args: any[]) => void;
  once?: boolean;
  priority?: number;
}

export class ServiceRegistry {
  private static services: Map<string, ServiceDefinition> = new Map();
  private static eventSubscriptions: Map<string, EventSubscription[]> = new Map();
  private static initialized = false;

  /**
   * Initialize the service registry
   */
  static async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      console.log('🔧 Initializing Service Registry...');
      
      // Register core services
      await this.registerCoreServices();
      
      // Setup event system
      this.setupEventSystem();
      
      this.initialized = true;
      console.log('✅ Service Registry initialized');
      
      // Emit initialization event
      this.emit('registry:initialized');
    } catch (error) {
      console.error('❌ Failed to initialize Service Registry:', error);
      throw error;
    }
  }

  /**
   * Register a service
   */
  static register(
    name: string,
    instance: any,
    options: {
      dependencies?: string[];
      lifecycle?: 'singleton' | 'transient' | 'scoped';
      metadata?: any;
      initialize?: boolean;
    } = {}
  ): void {
    try {
      const service: ServiceDefinition = {
        name,
        instance,
        dependencies: options.dependencies || [],
        initialized: false,
        lifecycle: options.lifecycle || 'singleton',
        metadata: options.metadata,
      };

      this.services.set(name, service);
      
      // Initialize service if requested
      if (options.initialize !== false) {
        this.initializeService(name);
      }
      
      console.log(`📋 Service registered: ${name} (${service.lifecycle})`);
      this.emit('service:registered', name, service);
    } catch (error) {
      console.error(`Error registering service ${name}:`, error);
    }
  }

  /**
   * Get a service instance
   */
  static get<T = any>(name: string): T | null {
    try {
      const service = this.services.get(name);
      if (!service) {
        console.warn(`Service not found: ${name}`);
        return null;
      }

      // Initialize if not already initialized
      if (!service.initialized) {
        this.initializeService(name);
      }

      // Handle lifecycle
      switch (service.lifecycle) {
        case 'singleton':
          return service.instance;
        
        case 'transient':
          // Create new instance each time
          if (typeof service.instance === 'function') {
            return new service.instance();
          }
          return service.instance;
        
        case 'scoped':
          // Return scoped instance (same as singleton for now)
          return service.instance;
        
        default:
          return service.instance;
      }
    } catch (error) {
      console.error(`Error getting service ${name}:`, error);
      return null;
    }
  }

  /**
   * Check if service exists
   */
  static has(name: string): boolean {
    return this.services.has(name);
  }

  /**
   * Unregister a service
   */
  static unregister(name: string): boolean {
    try {
      const service = this.services.get(name);
      if (!service) return false;

      // Call cleanup if available
      if (service.instance && typeof service.instance.cleanup === 'function') {
        service.instance.cleanup();
      }

      this.services.delete(name);
      console.log(`🗑️ Service unregistered: ${name}`);
      this.emit('service:unregistered', name);
      
      return true;
    } catch (error) {
      console.error(`Error unregistering service ${name}:`, error);
      return false;
    }
  }

  /**
   * Initialize a specific service
   */
  private static async initializeService(name: string): Promise<void> {
    try {
      const service = this.services.get(name);
      if (!service || service.initialized) return;

      // Check and initialize dependencies first
      for (const dependency of service.dependencies || []) {
        if (!this.has(dependency)) {
          throw new Error(`Dependency not found: ${dependency} (required by ${name})`);
        }
        
        const depService = this.services.get(dependency);
        if (depService && !depService.initialized) {
          await this.initializeService(dependency);
        }
      }

      // Initialize the service
      if (service.instance && typeof service.instance.initialize === 'function') {
        await service.instance.initialize();
      }

      service.initialized = true;
      console.log(`🚀 Service initialized: ${name}`);
      this.emit('service:initialized', name, service);
    } catch (error) {
      console.error(`Error initializing service ${name}:`, error);
      this.emit('service:error', name, error);
    }
  }

  /**
   * Register core application services
   */
  private static async registerCoreServices(): Promise<void> {
    try {
      // Register AppStateManager
      this.register('appStateManager', appStateManager, {
        lifecycle: 'singleton',
        metadata: { core: true, description: 'Centralized state management' },
      });

      // Register Music Source Factory (if available)
      try {
        const { musicSourceFactory } = await import('./sources/MusicSourceFactory');
        this.register('musicSourceFactory', musicSourceFactory, {
          dependencies: ['appStateManager'],
          lifecycle: 'singleton',
          metadata: { core: true, description: 'Music source management' },
        });
      } catch (error) {
        console.warn('MusicSourceFactory not available:', error);
      }

      // Register Car Integration (if available)
      try {
        const CarIntegration = await import('./CarIntegration');
        this.register('carIntegration', CarIntegration.default, {
          dependencies: ['appStateManager'],
          lifecycle: 'singleton',
          metadata: { core: true, description: 'Car platform integration' },
        });
      } catch (error) {
        console.warn('CarIntegration not available:', error);
      }

      // Register VK Integration (if available)
      try {
        const VKIntegration = await import('./VKIntegration');
        this.register('vkIntegration', VKIntegration, {
          dependencies: ['appStateManager'],
          lifecycle: 'singleton',
          metadata: { core: true, description: 'VK platform integration' },
        });
      } catch (error) {
        console.warn('VKIntegration not available:', error);
      }

      // Register Cache Manager
      try {
        const { CacheManager } = await import('./CacheManager');
        this.register('cacheManager', CacheManager, {
          dependencies: ['appStateManager'],
          lifecycle: 'singleton',
          metadata: { core: true, description: 'Unified cache management' },
        });
      } catch (error) {
        console.warn('CacheManager not available:', error);
      }

      console.log('🔧 Core services registered');
    } catch (error) {
      console.error('Error registering core services:', error);
    }
  }

  /**
   * Get all registered services
   */
  static getAll(): ServiceDefinition[] {
    return Array.from(this.services.values());
  }

  /**
   * Get services by metadata criteria
   */
  static getByMetadata(criteria: any): ServiceDefinition[] {
    return this.getAll().filter(service => {
      if (!service.metadata) return false;
      
      return Object.keys(criteria).every(key => 
        service.metadata[key] === criteria[key]
      );
    });
  }

  /**
   * Event System Methods
   */
  static on(event: string, callback: (...args: any[]) => void, options: { once?: boolean; priority?: number } = {}): void {
    if (!this.eventSubscriptions.has(event)) {
      this.eventSubscriptions.set(event, []);
    }

    const subscription: EventSubscription = {
      event,
      callback,
      once: options.once || false,
      priority: options.priority || 0,
    };

    const subscriptions = this.eventSubscriptions.get(event)!;
    subscriptions.push(subscription);
    
    // Sort by priority (higher priority first)
    subscriptions.sort((a, b) => (b.priority || 0) - (a.priority || 0));

    // Also register with AppStateManager
    appStateManager.on(event, callback);
  }

  static once(event: string, callback: (...args: any[]) => void): void {
    this.on(event, callback, { once: true });
  }

  static emit(event: string, ...args: any[]): void {
    // Emit through AppStateManager first
    appStateManager.emit(event, ...args);

    // Handle local subscriptions
    const subscriptions = this.eventSubscriptions.get(event);
    if (!subscriptions) return;

    const toRemove: number[] = [];

    subscriptions.forEach((subscription, index) => {
      try {
        subscription.callback(...args);
        
        if (subscription.once) {
          toRemove.push(index);
        }
      } catch (error) {
        console.error(`Error in event listener for ${event}:`, error);
      }
    });

    // Remove one-time subscriptions
    toRemove.reverse().forEach(index => {
      subscriptions.splice(index, 1);
    });
  }

  static off(event: string, callback?: (...args: any[]) => void): void {
    if (!callback) {
      // Remove all listeners for event
      this.eventSubscriptions.delete(event);
      return;
    }

    const subscriptions = this.eventSubscriptions.get(event);
    if (!subscriptions) return;

    const index = subscriptions.findIndex(sub => sub.callback === callback);
    if (index > -1) {
      subscriptions.splice(index, 1);
    }
  }

  /**
   * Setup core event system
   */
  private static setupEventSystem(): void {
    // App lifecycle events
    this.on('app:initialized', () => {
      console.log('📱 App initialized through service registry');
    });

    this.on('app:background', () => {
      console.log('📱 App moved to background');
      this.emit('services:suspend');
    });

    this.on('app:foreground', () => {
      console.log('📱 App moved to foreground');
      this.emit('services:resume');
    });

    // Service lifecycle events
    this.on('service:error', (name: string, error: Error) => {
      console.error(`Service error in ${name}:`, error);
    });

    // Music events
    this.on('music:source:changed', (oldSource: string, newSource: string) => {
      console.log(`🎵 Music source changed: ${oldSource} → ${newSource}`);
    });

    this.on('music:fetched', (source: string, tracks: any[]) => {
      console.log(`🎵 Music fetched from ${source}: ${tracks.length} tracks`);
    });

    // VK events
    this.on('vk:session:created', (session: any) => {
      console.log('🔐 VK session created');
    });

    this.on('vk:session:expired', () => {
      console.log('🔐 VK session expired');
    });

    // Car events
    this.on('car:connected', (type: string) => {
      console.log(`🚗 Car connected: ${type}`);
    });

    this.on('car:disconnected', () => {
      console.log('🚗 Car disconnected');
    });

    // Proxy events
    this.on('proxy:connected', (url: string) => {
      console.log(`🔗 Proxy connected: ${url}`);
    });

    this.on('proxy:disconnected', () => {
      console.log('🔗 Proxy disconnected');
    });

    // Cache events
    this.on('cache:cleared', (type: string) => {
      console.log(`🧹 Cache cleared: ${type}`);
    });

    console.log('📡 Event system setup completed');
  }

  /**
   * Plugin system support
   */
  static registerPlugin(name: string, plugin: any): void {
    this.register(`plugin:${name}`, plugin, {
      lifecycle: 'singleton',
      metadata: { 
        plugin: true, 
        name,
        version: plugin.version || '1.0.0',
        description: plugin.description || 'No description',
      },
    });

    // Initialize plugin if it has an init method
    if (plugin.init && typeof plugin.init === 'function') {
      plugin.init(this);
    }

    this.emit('plugin:registered', name, plugin);
  }

  static getPlugins(): ServiceDefinition[] {
    return this.getByMetadata({ plugin: true });
  }

  /**
   * Health check for services
   */
  static async healthCheck(): Promise<{ healthy: boolean; services: any[] }> {
    const results: any[] = [];
    let allHealthy = true;

    for (const [name, service] of this.services) {
      try {
        let healthy = true;
        let status = 'unknown';
        let details: any = {};

        if (service.instance && typeof service.instance.healthCheck === 'function') {
          const result = await service.instance.healthCheck();
          healthy = result.healthy;
          status = result.status;
          details = result.details || {};
        } else {
          status = service.initialized ? 'running' : 'not_initialized';
        }

        results.push({
          name,
          healthy,
          status,
          initialized: service.initialized,
          lifecycle: service.lifecycle,
          details,
        });

        if (!healthy) allHealthy = false;
      } catch (error) {
        results.push({
          name,
          healthy: false,
          status: 'error',
          initialized: service.initialized,
          lifecycle: service.lifecycle,
          error: error instanceof Error ? error.message : String(error),
        });
        allHealthy = false;
      }
    }

    return { healthy: allHealthy, services: results };
  }

  /**
   * Cleanup all services
   */
  static async cleanup(): Promise<void> {
    try {
      console.log('🧹 Cleaning up services...');
      
      // Cleanup services in reverse order of registration
      const services = Array.from(this.services.entries()).reverse();
      
      for (const [name, service] of services) {
        try {
          if (service.instance && typeof service.instance.cleanup === 'function') {
            await service.instance.cleanup();
          }
          console.log(`🧹 Service cleaned up: ${name}`);
        } catch (error) {
          console.error(`Error cleaning up service ${name}:`, error);
        }
      }
      
      // Clear all services and subscriptions
      this.services.clear();
      this.eventSubscriptions.clear();
      
      this.initialized = false;
      console.log('✅ Service registry cleanup completed');
    } catch (error) {
      console.error('Error during service cleanup:', error);
    }
  }
}

// Convenience exports
export const serviceRegistry = ServiceRegistry;

// Event system shortcuts
export const on = ServiceRegistry.on.bind(ServiceRegistry);
export const once = ServiceRegistry.once.bind(ServiceRegistry);
export const emit = ServiceRegistry.emit.bind(ServiceRegistry);
export const off = ServiceRegistry.off.bind(ServiceRegistry);

// Service access shortcuts
export const getService = ServiceRegistry.get.bind(ServiceRegistry);
export const hasService = ServiceRegistry.has.bind(ServiceRegistry);

export default ServiceRegistry;