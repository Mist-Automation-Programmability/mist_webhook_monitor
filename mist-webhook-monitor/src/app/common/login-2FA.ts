import { Component, ChangeDetectionStrategy } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';

@Component({
    selector: 'login-2fa',
    templateUrl: 'login-2fa.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class TwoFactorDialog {
    public twoFactor!: string;
    constructor(public dialogRef: MatDialogRef<TwoFactorDialog>) { }

    close2FA() {
        this.dialogRef.close(this.twoFactor);
    }
    cancel2FA(): void {
        this.dialogRef.close();
    }
}