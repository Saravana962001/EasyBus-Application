import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AdminService } from '../../../core/admin.service';
import { extractErrorMessage } from '../../../core/auth.service';
import { SmsRecord } from '../../../models/easybus.models';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar.component';

type SmsFilter = 'all' | 'Booking Confirmation' | 'Pickup Reminder';

@Component({
  selector: 'eb-sms-history',
  standalone: true,
  imports: [DatePipe, AdminSidebarComponent],
  template: `
    <div class="eb-admin-layout">
      <eb-admin-sidebar />

      <section class="eb-admin-main">
        <div class="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <h1 class="h3 fw-bold mb-1">SMS History</h1>
            <p class="text-muted small mb-0">Delivery records for Booking Confirmation and 15-minute Pickup Reminder SMS messages.</p>
          </div>
          <div class="d-flex gap-2">
            <button type="button" class="eb-btn eb-btn-sm" [class]="filterType() === 'all' ? 'eb-btn-primary' : 'eb-btn-outline'" (click)="filterType.set('all')">
              All
            </button>
            <button type="button" class="eb-btn eb-btn-sm" [class]="filterType() === 'Booking Confirmation' ? 'eb-btn-primary' : 'eb-btn-outline'" (click)="filterType.set('Booking Confirmation')">
              Confirmations
            </button>
            <button type="button" class="eb-btn eb-btn-sm" [class]="filterType() === 'Pickup Reminder' ? 'eb-btn-primary' : 'eb-btn-outline'" (click)="filterType.set('Pickup Reminder')">
              Pickup Reminders
            </button>
          </div>
        </div>

        @if (error()) {
          <div class="alert alert-danger">{{ error() }}</div>
        }

        <div class="eb-table-wrap">
          <table class="eb-table">
            <thead>
              <tr>
                <th>Customer Name</th>
                <th>Mobile Number</th>
                <th>Booking ID</th>
                <th>SMS Type</th>
                <th>Message Status</th>
                <th>Sent Date</th>
                <th>Failure Reason</th>
              </tr>
            </thead>
            <tbody>
              @for (sms of filteredSms(); track sms.id) {
                <tr>
                  <td class="fw-semibold">{{ sms.customerName }}</td>
                  <td class="eb-mono">{{ sms.mobile }}</td>
                  <td class="eb-mono">{{ sms.bookingId }}</td>
                  <td>{{ sms.smsType }}</td>
                  <td>
                    <span class="eb-status" [class]="sms.status === 'Sent' ? 'eb-status-sent' : (sms.status === 'Scheduled' ? 'eb-status-pending' : 'eb-status-failed')">
                      {{ sms.status }}
                    </span>
                  </td>
                  <td class="eb-num small">{{ sms.sentDate | date: 'yyyy-MM-dd HH:mm' }}</td>
                  <td class="small text-muted">{{ sms.failureReason || '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
})
export class SmsHistoryComponent implements OnInit {
  private readonly adminService = inject(AdminService);

  readonly smsList = signal<SmsRecord[]>([]);
  readonly filterType = signal<SmsFilter>('all');
  readonly error = signal('');

  readonly filteredSms = computed(() => {
    const f = this.filterType();
    if (f === 'all') return this.smsList();
    return this.smsList().filter((s) => s.smsType === f);
  });

  ngOnInit(): void {
    this.adminService.getSmsHistory().subscribe({
      next: (data) => this.smsList.set(data.smsHistory || []),
      error: (err) => this.error.set(extractErrorMessage(err)),
    });
  }
}
