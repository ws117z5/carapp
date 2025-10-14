#import <React/RCTBridgeModule.h>
#import <React/RCTLog.h>
#import <os/log.h>

@interface NativeLogger : NSObject <RCTBridgeModule>
@end

@implementation NativeLogger

RCT_EXPORT_MODULE();

+ (BOOL)requiresMainQueueSetup
{
    return NO;
}

RCT_EXPORT_METHOD(logDebug:(NSString *)tag message:(NSString *)message)
{
    os_log_with_type(OS_LOG_DEFAULT, OS_LOG_TYPE_DEBUG, "[%{public}@] %{public}@", 
                     tag ?: @"ReactNative", message ?: @"");
}

RCT_EXPORT_METHOD(logInfo:(NSString *)tag message:(NSString *)message)
{
    os_log_with_type(OS_LOG_DEFAULT, OS_LOG_TYPE_INFO, "[%{public}@] %{public}@", 
                     tag ?: @"ReactNative", message ?: @"");
}

RCT_EXPORT_METHOD(logWarn:(NSString *)tag message:(NSString *)message)
{
    os_log_with_type(OS_LOG_DEFAULT, OS_LOG_TYPE_DEFAULT, "[WARNING][%{public}@] %{public}@", 
                     tag ?: @"ReactNative", message ?: @"");
}

RCT_EXPORT_METHOD(logError:(NSString *)tag message:(NSString *)message)
{
    os_log_with_type(OS_LOG_DEFAULT, OS_LOG_TYPE_ERROR, "[%{public}@] %{public}@", 
                     tag ?: @"ReactNative", message ?: @"");
}

RCT_EXPORT_METHOD(logVerbose:(NSString *)tag message:(NSString *)message)
{
    os_log_with_type(OS_LOG_DEFAULT, OS_LOG_TYPE_DEBUG, "[VERBOSE][%{public}@] %{public}@", 
                     tag ?: @"ReactNative", message ?: @"");
}

RCT_EXPORT_METHOD(logEvent:(NSString *)eventName 
                  data:(NSString *)data 
                  resolver:(RCTPromiseResolveBlock)resolve 
                  rejecter:(RCTPromiseRejectBlock)reject)
{
    @try {
        NSString *logMessage = [NSString stringWithFormat:@"[EVENT] %@: %@", 
                               eventName ?: @"Unknown", data ?: @""];
        os_log_with_type(OS_LOG_DEFAULT, OS_LOG_TYPE_INFO, "[ReactNative_EVENT] %{public}@", logMessage);
        resolve(@YES);
    } @catch (NSException *exception) {
        reject(@"LOGGING_ERROR", @"Failed to log event", nil);
    }
}

RCT_EXPORT_METHOD(logNavigation:(NSString *)fromScreen toScreen:(NSString *)toScreen)
{
    NSString *logMessage = [NSString stringWithFormat:@"[NAVIGATION] %@ -> %@", 
                           fromScreen ?: @"Unknown", toScreen ?: @"Unknown"];
    os_log_with_type(OS_LOG_DEFAULT, OS_LOG_TYPE_INFO, "[ReactNative_NAV] %{public}@", logMessage);
}

RCT_EXPORT_METHOD(logUserAction:(NSString *)action 
                  component:(NSString *)component 
                  details:(NSString *)details)
{
    NSString *logMessage = [NSString stringWithFormat:@"[USER_ACTION] %@ on %@: %@", 
                           action ?: @"Unknown", 
                           component ?: @"Unknown",
                           details ?: @""];
    os_log_with_type(OS_LOG_DEFAULT, OS_LOG_TYPE_INFO, "[ReactNative_USER] %{public}@", logMessage);
}

RCT_EXPORT_METHOD(logNetworkRequest:(NSString *)method 
                  url:(NSString *)url 
                  statusCode:(NSInteger)statusCode 
                  duration:(NSString *)duration)
{
    NSString *logMessage = [NSString stringWithFormat:@"[NETWORK] %@ %@ -> %ld (%@ms)", 
                           method ?: @"Unknown", 
                           url ?: @"Unknown",
                           (long)statusCode,
                           duration ?: @"?"];
    os_log_with_type(OS_LOG_DEFAULT, OS_LOG_TYPE_INFO, "[ReactNative_NET] %{public}@", logMessage);
}

@end