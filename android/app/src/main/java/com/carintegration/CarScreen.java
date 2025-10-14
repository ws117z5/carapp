package com.carintegration;

import android.content.Intent;
import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.ListTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.Template;
import androidx.car.app.model.Action;

public class CarScreen extends Screen {
    
    public CarScreen(@NonNull CarContext carContext) {
        super(carContext);
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        ItemList.Builder itemListBuilder = new ItemList.Builder();
        
        itemListBuilder.addItem(
            new Row.Builder()
                .setTitle("Home")
                .setOnClickListener(() -> {
                    // Handle click
                })
                .build()
        );

        itemListBuilder.addItem(
            new Row.Builder()
                .setTitle("Music")
                .setOnClickListener(() -> {
                    // Handle click
                })
                .build()
        );

        return new ListTemplate.Builder()
            .setSingleList(itemListBuilder.build())
            .setTitle("Car App")
            .setHeaderAction(Action.APP_ICON)
            .build();
    }
}
