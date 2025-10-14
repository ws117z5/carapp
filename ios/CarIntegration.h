#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

#if __has_include(<CarPlay/CarPlay.h>)
#import <CarPlay/CarPlay.h>
#define CARPLAY_AVAILABLE 1
#else
#define CARPLAY_AVAILABLE 0
#endif

#if CARPLAY_AVAILABLE
@interface CarIntegration : RCTEventEmitter <RCTBridgeModule, CPListTemplateDelegate>
#else
@interface CarIntegration : RCTEventEmitter <RCTBridgeModule>
#endif

#if CARPLAY_AVAILABLE
@property (nonatomic, strong) CPInterfaceController *interfaceController;
@property (nonatomic, strong) CPWindow *window;
@property (nonatomic, strong) NSMutableArray *templateStack;
#endif

+ (instancetype)sharedInstance;
- (void)setInterfaceController:(id)interfaceController window:(id)window;

@end
