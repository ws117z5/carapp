#import "CarIntegration.h"
#import <React/RCTLog.h>
#import <MediaPlayer/MediaPlayer.h>

static CarIntegration *sharedInstance = nil;

@implementation CarIntegration

RCT_EXPORT_MODULE(CarIntegration)

+ (instancetype)sharedInstance {
    static dispatch_once_t onceToken;
    dispatch_once(&onceToken, ^{
        sharedInstance = [[self alloc] init];
    });
    return sharedInstance;
}

+ (BOOL)requiresMainQueueSetup {
    return YES;
}

- (instancetype)init {
    self = [super init];
    if (self) {
        #if CARPLAY_AVAILABLE
        _templateStack = [[NSMutableArray alloc] init];
        #endif
    }
    return self;
}

- (NSArray<NSString *> *)supportedEvents {
    return @[@"CarConnect", @"CarDisconnect", @"CarPlayItemSelect", @"PlayCommand", @"PauseCommand", @"NextCommand", @"PrevCommand"];
}

- (void)setInterfaceController:(id)interfaceController window:(id)window {
    #if CARPLAY_AVAILABLE
    self.interfaceController = interfaceController;
    self.window = window;
    #endif
}

RCT_EXPORT_METHOD(setTemplate:(NSDictionary *)templateData
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
    
    #if CARPLAY_AVAILABLE
    if (!self.interfaceController) {
        reject(@"NO_CARPLAY", @"CarPlay not connected", nil);
        return;
    }
    
    CPTemplate *template = [self createTemplateFromData:templateData];
    if (!template) {
        reject(@"INVALID_TEMPLATE", @"Invalid template data", nil);
        return;
    }
    
    [self.interfaceController setRootTemplate:template animated:YES completion:^(BOOL success, NSError * _Nullable error) {
        if (success) {
            [self.templateStack removeAllObjects];
            [self.templateStack addObject:template];
            resolve(@YES);
        } else {
            reject(@"TEMPLATE_ERROR", error.localizedDescription, error);
        }
    }];
    #else
    reject(@"NO_CARPLAY", @"CarPlay not available", nil);
    #endif
}

RCT_EXPORT_METHOD(pushTemplate:(NSDictionary *)templateData
                  animated:(BOOL)animated
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
    
    #if CARPLAY_AVAILABLE
    if (!self.interfaceController) {
        reject(@"NO_CARPLAY", @"CarPlay not connected", nil);
        return;
    }
    
    CPTemplate *template = [self createTemplateFromData:templateData];
    if (!template) {
        reject(@"INVALID_TEMPLATE", @"Invalid template data", nil);
        return;
    }
    
    [self.interfaceController pushTemplate:template animated:animated completion:^(BOOL success, NSError * _Nullable error) {
        if (success) {
            [self.templateStack addObject:template];
            resolve(@YES);
        } else {
            reject(@"TEMPLATE_ERROR", error.localizedDescription, error);
        }
    }];
    #else
    reject(@"NO_CARPLAY", @"CarPlay not available", nil);
    #endif
}

RCT_EXPORT_METHOD(popTemplate:(BOOL)animated
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
    
    #if CARPLAY_AVAILABLE
    if (!self.interfaceController) {
        reject(@"NO_CARPLAY", @"CarPlay not connected", nil);
        return;
    }
    
    if (self.templateStack.count <= 1) {
        reject(@"NO_TEMPLATES", @"No templates to pop", nil);
        return;
    }
    
    [self.interfaceController popTemplateAnimated:animated completion:^(BOOL success, NSError * _Nullable error) {
        if (success) {
            [self.templateStack removeLastObject];
            resolve(@YES);
        } else {
            reject(@"TEMPLATE_ERROR", error.localizedDescription, error);
        }
    }];
    #else
    reject(@"NO_CARPLAY", @"CarPlay not available", nil);
    #endif
}

RCT_EXPORT_METHOD(updateNowPlaying:(NSString *)title
                  artist:(NSString *)artist
                  artwork:(NSString *)artworkUrl
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
    
    MPNowPlayingInfoCenter *nowPlayingCenter = [MPNowPlayingInfoCenter defaultCenter];
    NSMutableDictionary *nowPlayingInfo = [[NSMutableDictionary alloc] init];
    
    [nowPlayingInfo setObject:title forKey:MPMediaItemPropertyTitle];
    [nowPlayingInfo setObject:artist forKey:MPMediaItemPropertyArtist];
    
    if (artworkUrl) {
        // In a real implementation, you'd load the image asynchronously
        // For now, we'll just set the text properties
    }
    
    nowPlayingCenter.nowPlayingInfo = nowPlayingInfo;
    resolve(@YES);
}

RCT_EXPORT_METHOD(isCarConnected:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
    #if CARPLAY_AVAILABLE
    resolve(@(self.interfaceController != nil));
    #else
    resolve(@NO);
    #endif
}

RCT_EXPORT_METHOD(getCarType:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
    #if CARPLAY_AVAILABLE
    if (self.interfaceController) {
        resolve(@"carplay");
    } else {
        resolve(@"none");
    }
    #else
    resolve(@"none");
    #endif
}

RCT_EXPORT_METHOD(testModule:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
    resolve(@"CarIntegration module is working!");
}

- (CPTemplate *)createTemplateFromData:(NSDictionary *)data {
    #if CARPLAY_AVAILABLE
    NSString *type = data[@"type"];
    
    if ([type isEqualToString:@"list"]) {
        return [self createListTemplate:data];
    } else if ([type isEqualToString:@"nowPlaying"]) {
        return [self createNowPlayingTemplate:data];
    }
    #endif
    
    return nil;
}

- (CPListTemplate *)createListTemplate:(NSDictionary *)data {
    #if CARPLAY_AVAILABLE
    NSString *title = data[@"title"];
    NSArray *sectionsData = data[@"sections"];
    
    NSMutableArray *sections = [[NSMutableArray alloc] init];
    
    for (NSDictionary *sectionData in sectionsData) {
        NSString *sectionTitle = sectionData[@"title"];
        NSArray *itemsData = sectionData[@"items"];
        
        NSMutableArray *items = [[NSMutableArray alloc] init];
        
        for (NSDictionary *itemData in itemsData) {
            NSString *itemTitle = itemData[@"title"];
            NSString *subtitle = itemData[@"subtitle"];
            NSString *itemId = itemData[@"id"];
            
            CPListItem *listItem = [[CPListItem alloc] initWithText:itemTitle detailText:subtitle];
            listItem.userInfo = @{@"id": itemId};
            
            [items addObject:listItem];
        }
        
        CPListSection *section = [[CPListSection alloc] initWithItems:items header:sectionTitle sectionIndexTitle:nil];
        [sections addObject:section];
    }
    
    CPListTemplate *listTemplate = [[CPListTemplate alloc] initWithTitle:title sections:sections];
    listTemplate.delegate = self;
    
    return listTemplate;
    #else
    return nil;
    #endif
}

- (CPNowPlayingTemplate *)createNowPlayingTemplate:(NSDictionary *)data {
    #if CARPLAY_AVAILABLE
    CPNowPlayingTemplate *nowPlayingTemplate = [CPNowPlayingTemplate sharedTemplate];
    return nowPlayingTemplate;
    #else
    return nil;
    #endif
}

#if CARPLAY_AVAILABLE
// CPListTemplateDelegate
- (void)listTemplate:(CPListTemplate *)listTemplate didSelectListItem:(CPListItem *)item completionHandler:(void (^)(void))completionHandler {
    NSString *itemId = item.userInfo[@"id"];
    if (itemId) {
        [self sendEventWithName:@"CarPlayItemSelect" body:itemId];
    }
    completionHandler();
}
#endif

// Required for NativeEventEmitter
RCT_EXPORT_METHOD(addListener:(NSString *)eventName) {
    // Required for NativeEventEmitter - no-op for now
}

RCT_EXPORT_METHOD(removeListeners:(NSNumber *)count) {
    // Required for NativeEventEmitter - no-op for now
}

@end
