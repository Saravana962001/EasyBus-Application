import { Component } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import Swal from 'sweetalert2';

@Component({
  selector: 'eb-contact',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="eb-page-section">
      <div class="eb-container">
        <div class="row g-4 align-items-start">
          <div class="col-lg-5">
            <h1 class="eb-page-title mb-2">Contact Us</h1>
            <p class="text-muted mb-4">
              Questions about routes, boarding points, or booking cancellations? Our travel desk is available daily.
            </p>

            <div class="eb-card d-flex flex-column gap-3">
              <div>
                <div class="small text-muted">24x7 Passenger Helpline</div>
                <div class="fw-bold eb-mono">+91 44 2810 4500</div>
              </div>
              <div>
                <div class="small text-muted">Support Email</div>
                <div class="fw-bold">support&#64;easybus.com</div>
              </div>
              <div>
                <div class="small text-muted">Operations Office</div>
                <div class="fw-semibold">EasyBus Travels Pvt. Ltd., Guindy Transit Hub, Chennai 600032</div>
              </div>
            </div>
          </div>

          <div class="col-lg-7">
            <div class="eb-card">
              <h2 class="h5 fw-bold mb-3">Send an Inquiry</h2>
              <form #contactForm="ngForm" (ngSubmit)="sendContact(contactForm)" novalidate>
                <div class="row g-3">
                  <div class="col-md-6">
                    <label for="cnt-name" class="eb-form-label">Your Name *</label>
                    <input id="cnt-name" name="name" type="text" class="eb-form-control" [(ngModel)]="name" required />
                  </div>
                  <div class="col-md-6">
                    <label for="cnt-mobile" class="eb-form-label">Mobile Number *</label>
                    <input id="cnt-mobile" name="mobile" type="tel" maxlength="10" class="eb-form-control eb-mono" [(ngModel)]="mobile" required />
                  </div>
                  <div class="col-12">
                    <label for="cnt-msg" class="eb-form-label">Message *</label>
                    <textarea id="cnt-msg" name="message" rows="4" class="eb-form-control" [(ngModel)]="message" required></textarea>
                  </div>
                </div>
                <div class="mt-3">
                  <button type="submit" class="eb-btn eb-btn-primary">Send Message</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class ContactComponent {
  name = '';
  mobile = '';
  message = '';

  sendContact(form: NgForm): void {
    if (form.invalid) return;
    void Swal.fire({
      icon: 'success',
      title: 'Message Received',
      text: 'Our EasyBus support desk will reach out shortly.',
      confirmButtonColor: '#0B1F3A',
    });
    this.name = '';
    this.mobile = '';
    this.message = '';
    form.resetForm();
  }
}
